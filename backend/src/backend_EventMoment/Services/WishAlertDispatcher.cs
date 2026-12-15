using backend_EventMoment.Data;
using backend_EventMoment.Services.Email;
using Microsoft.EntityFrameworkCore;

namespace backend_EventMoment.Services
{
    // Prévient par e-mail (au plus une fois par heure) le propriétaire d'un lien qui a de
    // nouveaux vœux non lus, et efface les empreintes des expéditeurs après 90 jours.
    public class WishAlertDispatcher : BackgroundService
    {
        private static readonly TimeSpan Interval = TimeSpan.FromMinutes(10);

        private readonly IServiceScopeFactory _scopeFactory;
        private readonly ILogger<WishAlertDispatcher> _logger;

        public WishAlertDispatcher(IServiceScopeFactory scopeFactory, ILogger<WishAlertDispatcher> logger)
        {
            _scopeFactory = scopeFactory;
            _logger = logger;
        }

        protected override async Task ExecuteAsync(CancellationToken stoppingToken)
        {
            using var timer = new PeriodicTimer(Interval);
            do
            {
                try
                {
                    using var scope = _scopeFactory.CreateScope();
                    var services = scope.ServiceProvider;
                    var db = services.GetRequiredService<AdminDbContext>();
                    await SendDueAsync(db, services.GetRequiredService<WishService>(), services.GetRequiredService<IEmailSender>(),
                        services.GetRequiredService<IConfiguration>()["Frontend:BaseUrl"] ?? "http://localhost:5173",
                        DateTimeOffset.UtcNow, _logger, stoppingToken);
                    await ForgetSendersAsync(db, DateTimeOffset.UtcNow.AddDays(-90), stoppingToken);
                }
                catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
                {
                    _logger.LogError(ex, "Échec du traitement des alertes de vœux.");
                }
            }
            while (await timer.WaitForNextTickAsync(stoppingToken));
        }

        public static async Task SendDueAsync(AdminDbContext db, WishService wishes, IEmailSender email, string baseUrl,
            DateTimeOffset now, ILogger? logger = null, CancellationToken ct = default)
        {
            var hourAgo = now.AddHours(-1);
            var due = await db.WishPages.IgnoreQueryFilters()
                .Where(p => p.EmailAlerts && p.IsOpen && p.SuspendedAt == null && (p.LastAlertAt == null || p.LastAlertAt < hourAgo))
                .Select(p => new
                {
                    Page = p,
                    Email = db.Organizers.Where(o => o.Id == p.OrganizerId && o.IsActive).Select(o => o.Email).FirstOrDefault(),
                    Count = db.Wishes.Count(w => w.OrganizerId == p.OrganizerId && !w.IsRead
                        && (p.LastAlertAt == null || w.CreatedAt > p.LastAlertAt)),
                })
                .Where(x => x.Count > 0 && x.Email != null)
                .ToListAsync(ct);

            var site = baseUrl.TrimEnd('/');
            foreach (var item in due)
            {
                // Noté avant l'envoi : un plantage en cours d'envoi ne provoque pas de doublon.
                item.Page.LastAlertAt = now;
                try
                {
                    await db.SaveChangesAsync(ct);
                }
                catch (DbUpdateConcurrencyException)
                {
                    db.Entry(item.Page).State = EntityState.Detached; // une autre instance s'en charge
                    continue;
                }

                var x = item.Count > 1 ? "x" : "";
                // Le texte des vœux n'est jamais dans l'e-mail : il peut être blessant et se lit
                // dans la boîte, où l'on peut bloquer et signaler.
                var unsubscribe = EmailLayout.E($"{site}/mes-voeux/alertes?jeton={wishes.UnsubscribeToken(item.Page.OrganizerId)}");
                var html = EmailLayout.Render(new EmailMessage
                {
                    Preheader = "Anonyme ou signé ? Ouvre-les pour le découvrir.",
                    Kicker = "Mes vœux",
                    Title = $"{item.Page.DisplayName}, {(item.Page.IsBusiness ? "vous avez" : "tu as")} reçu {item.Count} nouveau{x} vœu{x} !",
                    Subtitle = "Anonyme ou signé ? Ouvre ta boîte pour le découvrir.",
                    BodyHtml = EmailLayout.P("Astuce : republie ton vœu préféré en statut, avec ton lien, pour en recevoir encore plus."),
                    ButtonText = "Ouvrir mes vœux",
                    ButtonUrl = $"{site}/mes-voeux",
                    NoteHtml = $"<a href=\"{unsubscribe}\" style=\"color:#6A6385;text-decoration:underline;\">Ne plus recevoir ces e-mails</a>",
                    FooterReason = "Vous recevez cet e-mail car vous avez un lien de vœux sur TBF MOMENT.",
                });
                try
                {
                    if (!await email.SendAsync(item.Email!, $"🎁 {item.Count} nouveau{x} vœu{x} pour toi", html))
                        logger?.LogWarning("Alerte de vœux non envoyée au compte {OrganizerId}", item.Page.OrganizerId);
                }
                catch (Exception ex)
                {
                    logger?.LogWarning(ex, "Alerte de vœux non envoyée au compte {OrganizerId}", item.Page.OrganizerId);
                }
            }
        }

        private static async Task ForgetSendersAsync(AdminDbContext db, DateTimeOffset before, CancellationToken ct)
        {
            await db.Wishes.IgnoreQueryFilters().Where(w => w.CreatedAt < before && (w.DeviceHash != null || w.IpHash != null))
                .ExecuteUpdateAsync(s => s.SetProperty(w => w.DeviceHash, (string?)null).SetProperty(w => w.IpHash, (string?)null), ct);
            await db.WishPageReports.Where(r => r.CreatedAt < before).ExecuteDeleteAsync(ct);
        }
    }
}
