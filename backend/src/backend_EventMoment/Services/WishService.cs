using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using backend_EventMoment.Data;
using backend_EventMoment.Dtos;
using backend_EventMoment.Models;
using backend_EventMoment.Services.Email;
using Microsoft.EntityFrameworkCore;

namespace backend_EventMoment.Services
{
    public class TooManyWishesException(string message) : Exception(message);

    public class WishService
    {
        // Lien public et sans compte : plafonds pour qu'un robot ne remplisse pas la base.
        public const int MaxWishes = 2000;
        public const int MaxPerDevicePerHour = 10;
        // Beaucoup d'abonnés mobiles partagent la même IP : ne pas descendre plus bas.
        public const int MaxPerIpPerHour = 30;
        public const int MaxPerPagePerDay = 300;
        public const int ReportsBeforeSuspension = 3;
        public const int MaxPrintOrdersPerDay = 3;

        public const string SlugRule = "3 à 20 caractères : lettres minuscules, chiffres, point ou tiret.";
        public const string SlugTaken = "Ce lien est déjà pris, essaie une variante.";
        public const string SlugRefused = "Ce nom n'est pas disponible.";

        private static readonly Regex SlugPattern = new(@"^[a-z0-9][a-z0-9._-]{2,19}\z", RegexOptions.Compiled);
        private static readonly HashSet<string> ReservedSlugs = new(StringComparer.Ordinal)
        {
            "support", "aide", "contact", "moderation", "officiel", "api", "www", "status", "unsubscribe", "available", "envoyes",
        };

        private readonly AdminDbContext _context;
        private readonly RlsBypass? _bypass;
        private readonly IConfiguration? _config;
        private readonly IEmailSender? _email;
        private readonly ILogger<WishService>? _logger;
        private readonly IUploadStorage? _uploads;

        public WishService(AdminDbContext context, RlsBypass? bypass = null, IConfiguration? config = null,
            IEmailSender? email = null, ILogger<WishService>? logger = null, IUploadStorage? uploads = null)
        {
            _context = context;
            _bypass = bypass;
            _config = config;
            _email = email;
            _logger = logger;
            _uploads = uploads;
        }

        // ── Propriétaire du lien ────────────────────────────────────────────────────

        public async Task<MyWishesDto> GetMineAsync(Guid organizerId)
        {
            var page = await _context.WishPages.AsNoTracking().FirstOrDefaultAsync(p => p.OrganizerId == organizerId);
            var wishes = await _context.Wishes.AsNoTracking()
                .Where(w => w.OrganizerId == organizerId)
                .OrderByDescending(w => w.CreatedAt)
                .Select(w => new WishDto(w.Id, w.AuthorName, w.Message, w.IsRead, w.ThankedAt != null, w.ReportedAt != null, w.CreatedAt))
                .ToListAsync();
            return new MyWishesDto(page == null ? null : Map(page), wishes);
        }

        public async Task<WishPageDto> CreatePageAsync(CreateWishPageDto dto, Guid organizerId)
        {
            var page = await _context.WishPages.FirstOrDefaultAsync(p => p.OrganizerId == organizerId);
            if (page != null)
                return Map(page);

            await EmailVerificationGuard.EnsureAsync(_context, organizerId);
            var name = dto.DisplayName.Trim();
            // Le nom s'affiche en public et dans l'aperçu WhatsApp du lien.
            if (WishFilter.Check(name, BlockedWords) != null)
                throw new InvalidOperationException(dto.IsBusiness
                    ? "Choisissez un nom, sans lien ni numéro."
                    : "Choisis un prénom, sans lien ni numéro.");

            var slug = dto.Slug?.Trim();
            if (string.IsNullOrEmpty(slug))
                slug = $"{SlugGenerator.Slugify(name)}-{Guid.NewGuid().ToString("N")[..6]}";
            else if (await CheckSlugAsync(slug) is { Available: false } refused)
                throw new InvalidOperationException(refused.Reason);

            page = new WishPage
            {
                OrganizerId = organizerId,
                Slug = slug,
                DisplayName = name,
                Theme = dto.Theme ?? WishTheme.Noel,
                IsBusiness = dto.IsBusiness,
                Color = dto.IsBusiness ? dto.Color : null,
                CreatedAt = DateTimeOffset.UtcNow,
            };
            _context.WishPages.Add(page);
            try
            {
                await _context.SaveChangesAsync();
            }
            catch (DbUpdateException)
            {
                // Double clic (le lien vient d'être créé), ou adresse prise entre-temps.
                _context.ChangeTracker.Clear();
                page = await _context.WishPages.FirstOrDefaultAsync(p => p.OrganizerId == organizerId)
                    ?? throw new InvalidOperationException(SlugTaken);
            }
            return Map(page);
        }

        public async Task<WishSlugAvailabilityDto> CheckSlugAsync(string slug)
        {
            if (!SlugPattern.IsMatch(slug))
                return new(false, SlugRule);
            if (ReservedSlugs.Contains(slug) || slug.StartsWith("tbf") || slug.StartsWith("admin")
                || WishFilter.Check(Regex.Replace(slug, "[._-]", " "), BlockedWords) != null)
                return new(false, SlugRefused);
            // Les liens des autres comptes sont invisibles pour un organisateur connecté.
            using var scope = _bypass?.Begin();
            return await _context.WishPages.IgnoreQueryFilters().AnyAsync(p => p.Slug == slug)
                ? new(false, SlugTaken)
                : new(true, null);
        }

        public async Task<WishPageDto> UpdatePageAsync(UpdateWishPageDto dto, Guid organizerId)
        {
            var page = await FindMyPageAsync(organizerId);
            var greeting = dto.Greeting?.Trim();
            // Affiché en public : mêmes règles que pour les vœux reçus.
            if (WishFilter.Check(greeting, BlockedWords) is { } refusal)
                throw new InvalidOperationException(refusal);
            string? oldPhoto = null;
            if (greeting == "")
            {
                oldPhoto = page.GreetingPhotoUrl;
                page.Greeting = page.GreetingPhotoUrl = null;
            }
            else
                page.Greeting = greeting ?? page.Greeting;
            page.IsOpen = dto.IsOpen ?? page.IsOpen;
            page.EmailAlerts = dto.EmailAlerts ?? page.EmailAlerts;
            page.Theme = dto.Theme ?? page.Theme;
            if (page.IsBusiness)
                page.Color = dto.Color ?? page.Color;
            await _context.SaveChangesAsync();
            await DeleteImageAsync(oldPhoto);
            return Map(page);
        }

        // Images déjà validées et réduites (WishesController).
        public Task<WishPageDto> UpdateLogoAsync(IFormFile file, string extension, Guid organizerId) =>
            ReplaceImageAsync(file, extension, organizerId, p => p.IsBusiness, p => p.LogoUrl, (p, url) => p.LogoUrl = url);

        public Task<WishPageDto> UpdatePhotoAsync(IFormFile file, string extension, Guid organizerId) =>
            ReplaceImageAsync(file, extension, organizerId, _ => true, p => p.GreetingPhotoUrl, (p, url) => p.GreetingPhotoUrl = url);

        public async Task<WishPageDto> DeletePhotoAsync(Guid organizerId)
        {
            var page = await FindMyPageAsync(organizerId);
            var previous = page.GreetingPhotoUrl;
            page.GreetingPhotoUrl = null;
            await _context.SaveChangesAsync();
            await DeleteImageAsync(previous);
            return Map(page);
        }

        // L'ancienne image est effacée du stockage une fois la nouvelle enregistrée.
        private async Task<WishPageDto> ReplaceImageAsync(IFormFile file, string extension, Guid organizerId,
            Func<WishPage, bool> allowed, Func<WishPage, string?> get, Action<WishPage, string> set)
        {
            if (_uploads == null)
                throw new InvalidOperationException("Le stockage d'images n'est pas disponible.");
            var page = await FindMyPageAsync(organizerId);
            if (!allowed(page))
                throw new KeyNotFoundException("Lien de vœux introuvable.");
            var previous = get(page);
            var url = await _uploads.SaveImageAsync(file, UploadFolder.Avatars, organizerId, extension);
            set(page, url);
            try
            {
                await _context.SaveChangesAsync();
            }
            catch
            {
                await _uploads.DeleteFileAsync(url);
                throw;
            }
            await DeleteImageAsync(previous);
            return Map(page);
        }

        private Task DeleteImageAsync(string? url) =>
            url == null || _uploads == null ? Task.CompletedTask : _uploads.DeleteFileAsync(url);

        private async Task<WishPage> FindMyPageAsync(Guid organizerId) =>
            await _context.WishPages.FirstOrDefaultAsync(p => p.OrganizerId == organizerId)
                ?? throw new KeyNotFoundException("Lien de vœux introuvable.");

        public Task<bool> MarkReadAsync(Guid id, Guid organizerId) =>
            UpdateWishAsync(id, organizerId, w => w.IsRead = true);

        // L'expéditeur l'apprend dans « Mes vœux envoyés » ; le propriétaire ne sait pas qui il remercie.
        public Task<bool> ThankAsync(Guid id, Guid organizerId) =>
            UpdateWishAsync(id, organizerId, w =>
            {
                w.IsRead = true;
                w.ThankedAt ??= DateTimeOffset.UtcNow;
            });

        private async Task<bool> UpdateWishAsync(Guid id, Guid organizerId, Action<Wish> change)
        {
            var wish = await FindMineAsync(id, organizerId);
            if (wish == null)
                return false;
            change(wish);
            await _context.SaveChangesAsync();
            return true;
        }

        public async Task<bool> DeleteAsync(Guid id, Guid organizerId)
        {
            var wish = await FindMineAsync(id, organizerId);
            if (wish == null)
                return false;
            _context.Wishes.Remove(wish);
            await _context.SaveChangesAsync();
            return true;
        }

        // Bloque l'appareil de l'expéditeur et retire tous ses vœux de ce lien.
        public async Task<bool> BlockAsync(Guid id, Guid organizerId)
        {
            var wish = await FindMineAsync(id, organizerId);
            if (wish == null)
                return false;
            if (wish.DeviceHash is not { } device)
                throw new InvalidOperationException("L'auteur de ce vœu ne peut plus être bloqué. Tu peux supprimer le vœu.");

            if (!await _context.WishBlocks.AnyAsync(b => b.OrganizerId == organizerId && b.DeviceHash == device))
                _context.WishBlocks.Add(new WishBlock { OrganizerId = organizerId, DeviceHash = device, CreatedAt = DateTimeOffset.UtcNow });
            _context.Wishes.RemoveRange(await _context.Wishes
                .Where(w => w.OrganizerId == organizerId && w.DeviceHash == device).ToListAsync());
            await _context.SaveChangesAsync();
            return true;
        }

        public async Task<bool> ReportWishAsync(Guid id, Guid organizerId)
        {
            var wish = await FindMineAsync(id, organizerId);
            if (wish == null)
                return false;
            if (wish.ReportedAt != null)
                return true;
            wish.ReportedAt = DateTimeOffset.UtcNow;
            await _context.SaveChangesAsync();
            var slug = await _context.WishPages.Where(p => p.OrganizerId == organizerId).Select(p => p.Slug).FirstAsync();
            await NotifyTeamAsync("Vœu signalé", $"Vœu {wish.Id} reçu sur /v/{slug}", wish.Message);
            return true;
        }

        public async Task<WishPrintOrderDto> OrderPrintAsync(CreateWishPrintOrderDto dto, Guid organizerId)
        {
            var since = DateTimeOffset.UtcNow.AddDays(-1);
            if (await _context.WishPrintOrders.CountAsync(o => o.OrganizerId == organizerId && o.CreatedAt > since) >= MaxPrintOrdersPerDay)
                throw new TooManyWishesException("Tu as déjà envoyé plusieurs demandes aujourd'hui. Réessaie demain.");

            var ids = dto.WishIds.Distinct().ToList();
            var wishes = await _context.Wishes.AsNoTracking()
                .Where(w => w.OrganizerId == organizerId && ids.Contains(w.Id)).OrderBy(w => w.CreatedAt).ToListAsync();
            if (wishes.Count != ids.Count)
                throw new InvalidOperationException("Un des vœux choisis n'existe plus. Recharge la page.");

            var order = new WishPrintOrder
            {
                Id = Guid.NewGuid(),
                OrganizerId = organizerId,
                Number = $"TBF-{RandomNumberGenerator.GetHexString(8)}",
                Product = dto.Product,
                WishesText = string.Join("\n", wishes.Select(w => $"« {w.Message} » — {w.AuthorName ?? "Anonyme"}")),
                Phone = dto.Phone.Trim(),
                City = dto.City.Trim(),
                CreatedAt = DateTimeOffset.UtcNow,
            };
            _context.WishPrintOrders.Add(order);
            await _context.SaveChangesAsync();
            await NotifyTeamAsync($"Impression {order.Number}",
                $"{order.Product} · WhatsApp {order.Phone} · {order.City}", order.WishesText);
            return new WishPrintOrderDto(order.Number);
        }

        // ── Public, sans compte ─────────────────────────────────────────────────────

        public async Task<PublicWishPageDto?> GetPublicAsync(string slug)
        {
            var page = await FindOpenPageAsync(slug);
            if (page == null)
                return null;
            var count = await _context.Wishes.IgnoreQueryFilters().CountAsync(w => w.OrganizerId == page.OrganizerId);
            return new PublicWishPageDto(page.Slug, page.DisplayName, page.Theme, count, page.IsBusiness, page.LogoUrl, page.Color,
                page.Greeting, page.Greeting == null ? null : page.GreetingPhotoUrl);
        }

        // null : lien introuvable ou fermé.
        public async Task<SentWishDto?> CreatePublicAsync(string slug, CreateWishDto dto, string? device = null, string? ip = null)
        {
            var page = await FindOpenPageAsync(slug);
            if (page == null)
                return null;

            var message = dto.Message.Trim();
            var author = string.IsNullOrWhiteSpace(dto.AuthorName) ? null : dto.AuthorName.Trim();
            if (message.Length < 3)
                throw new InvalidOperationException("Écris quelques mots pour ton vœu.");
            if ((WishFilter.Check(message, BlockedWords) ?? WishFilter.Check(author, BlockedWords)) is { } refusal)
                throw new InvalidOperationException(refusal);

            var token = RandomNumberGenerator.GetHexString(32, lowercase: true);
            var deviceHash = Hash("device", device);
            // L'expéditeur bloqué reçoit la même réponse que les autres : il ne sait pas qu'il l'est.
            if (deviceHash != null && await _context.WishBlocks.IgnoreQueryFilters()
                    .AnyAsync(b => b.OrganizerId == page.OrganizerId && b.DeviceHash == deviceHash))
                return new SentWishDto(token);

            var ipHash = ClientAddress.IsInternal(ip) ? null : Hash("ip", ip);
            var now = DateTimeOffset.UtcNow;
            var hourAgo = now.AddHours(-1);
            var dayAgo = now.AddDays(-1);
            var wishes = _context.Wishes.IgnoreQueryFilters();
            if ((deviceHash != null && await wishes.CountAsync(w => w.DeviceHash == deviceHash && w.CreatedAt > hourAgo) >= MaxPerDevicePerHour)
                || (ipHash != null && await wishes.CountAsync(w => w.IpHash == ipHash && w.CreatedAt > hourAgo) >= MaxPerIpPerHour))
                throw new TooManyWishesException("Tu as déjà envoyé beaucoup de vœux. Réessaie dans un moment.");
            if (await wishes.CountAsync(w => w.OrganizerId == page.OrganizerId) >= MaxWishes
                || await wishes.CountAsync(w => w.OrganizerId == page.OrganizerId && w.CreatedAt > dayAgo) >= MaxPerPagePerDay)
                throw new TooManyWishesException("Cette boîte à vœux est pleine.");

            _context.Wishes.Add(new Wish
            {
                Id = Guid.NewGuid(),
                OrganizerId = page.OrganizerId,
                AuthorName = author,
                Message = message,
                DeviceHash = deviceHash,
                IpHash = ipHash,
                TrackHash = Hash("track", token),
                CreatedAt = now,
            });
            await _context.SaveChangesAsync();
            return new SentWishDto(token);
        }

        // Vœu supprimé ou jamais remis (expéditeur bloqué) : absent de la réponse.
        public async Task<List<WishStatusDto>> GetStatusesAsync(IEnumerable<string> tokens)
        {
            var byHash = tokens.Where(t => t is { Length: 32 }).Distinct().ToDictionary(t => Hash("track", t) ?? "");
            var hashes = byHash.Keys.ToList();
            var found = await _context.Wishes.IgnoreQueryFilters().AsNoTracking()
                .Where(w => w.TrackHash != null && hashes.Contains(w.TrackHash))
                .Select(w => new { w.TrackHash, w.IsRead, w.ThankedAt })
                .ToListAsync();
            return found.Select(w => new WishStatusDto(byHash[w.TrackHash!], w.IsRead, w.ThankedAt != null)).ToList();
        }

        // Trois visiteurs différents (par IP : l'identifiant d'appareil se change à volonté)
        // suffisent à retirer le lien jusqu'à la vérification de l'équipe.
        public async Task<bool> ReportPageAsync(string slug, string ip)
        {
            var page = await FindOpenPageAsync(slug);
            if (page == null)
                return false;
            // Adresse interne : un seul signaleur possible, l'équipe est prévenue mais le lien reste ouvert.
            var reporter = Hash("ip", ClientAddress.IsInternal(ip) ? "interne" : ip)!;
            var reports = _context.WishPageReports.Where(r => r.OrganizerId == page.OrganizerId);
            if (await reports.AnyAsync(r => r.ReporterHash == reporter))
                return true;
            _context.WishPageReports.Add(new WishPageReport
            {
                OrganizerId = page.OrganizerId,
                ReporterHash = reporter,
                CreatedAt = DateTimeOffset.UtcNow,
            });
            await _context.SaveChangesAsync();

            var count = await reports.CountAsync();
            var suspended = count >= ReportsBeforeSuspension;
            if (suspended)
            {
                var tracked = await _context.WishPages.IgnoreQueryFilters().FirstAsync(p => p.OrganizerId == page.OrganizerId);
                tracked.SuspendedAt = DateTimeOffset.UtcNow;
                await _context.SaveChangesAsync();
            }
            await NotifyTeamAsync("Lien de vœux signalé",
                $"/v/{page.Slug} ({page.DisplayName}) · {count} signalement(s){(suspended ? " · lien retiré" : "")}", null);
            return true;
        }

        // Lien des e-mails d'alerte : signé, il coupe les alertes sans connexion.
        public string UnsubscribeToken(Guid organizerId) => $"{organizerId:N}{Hash("unsubscribe", organizerId.ToString("N"))}";

        public async Task<bool> UnsubscribeAsync(string token)
        {
            if (token.Length != 96 || !Guid.TryParseExact(token[..32], "N", out var organizerId)
                || !CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(token), Encoding.UTF8.GetBytes(UnsubscribeToken(organizerId))))
                return false;
            var page = await _context.WishPages.IgnoreQueryFilters().FirstOrDefaultAsync(p => p.OrganizerId == organizerId);
            if (page == null)
                return false;
            page.EmailAlerts = false;
            await _context.SaveChangesAsync();
            return true;
        }

        private string? BlockedWords => _config?["Wishes:BlockedWords"];

        private Task<Wish?> FindMineAsync(Guid id, Guid organizerId) =>
            _context.Wishes.FirstOrDefaultAsync(w => w.Id == id && w.OrganizerId == organizerId);

        // Requête anonyme : filtres organisateur ignorés ; lien ouvert et compte actif seulement.
        // Les claviers de téléphone mettent une majuscule à l'adresse tapée à la main.
        private Task<WishPage?> FindOpenPageAsync(string slug) =>
            _context.WishPages.IgnoreQueryFilters().AsNoTracking()
                .FirstOrDefaultAsync(p => p.Slug == slug.ToLowerInvariant() && p.IsOpen && p.SuspendedAt == null
                    && _context.Organizers.Any(o => o.Id == p.OrganizerId && o.IsActive));

        // Empreinte salée par la clé du serveur : ni l'IP ni l'appareil ne se retrouvent depuis la base.
        private string? Hash(string purpose, string? value) => string.IsNullOrWhiteSpace(value)
            ? null
            : Convert.ToHexString(HMACSHA256.HashData(Encoding.UTF8.GetBytes(_config?["Jwt:Key"] ?? ""),
                Encoding.UTF8.GetBytes($"wish-{purpose}:{value}"))).ToLowerInvariant();

        private async Task NotifyTeamAsync(string title, string subtitle, string? text)
        {
            if (_email == null)
                return;
            var html = EmailLayout.Render(new EmailMessage
            {
                Preheader = subtitle,
                Kicker = "Liens de vœux",
                Title = title,
                Subtitle = subtitle,
                BodyHtml = string.IsNullOrEmpty(text) ? "" : EmailLayout.P(EmailLayout.E(text).Replace("\n", "<br>")),
                SignatureHtml = "<b>TBF MOMENT</b> · notification automatique",
                FooterReason = "Vous recevez cet e-mail en tant qu'administrateur de TBF MOMENT.",
            });
            foreach (var to in AdminNotificationRecipients.Get(_config))
            {
                try
                {
                    if (!await _email.SendAsync(to, title, html))
                        _logger?.LogWarning("Notification « {Title} » non envoyée", title);
                }
                catch (Exception ex)
                {
                    _logger?.LogWarning(ex, "Notification « {Title} » non envoyée", title);
                }
            }
        }

        private static WishPageDto Map(WishPage page) =>
            new(page.Slug, page.DisplayName, page.IsOpen, page.Theme, page.EmailAlerts, page.SuspendedAt != null,
                page.IsBusiness, page.LogoUrl, page.Color, page.Greeting, page.GreetingPhotoUrl);
    }
}
