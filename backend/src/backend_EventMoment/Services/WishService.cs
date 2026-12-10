using backend_EventMoment.Data;
using backend_EventMoment.Dtos;
using backend_EventMoment.Models;
using Microsoft.EntityFrameworkCore;

namespace backend_EventMoment.Services
{
    public class WishService
    {
        // Lien public et sans compte : plafond pour qu'un robot ne remplisse pas la base.
        public const int MaxWishes = 2000;

        private readonly AdminDbContext _context;

        public WishService(AdminDbContext context)
        {
            _context = context;
        }

        public async Task<MyWishesDto> GetMineAsync(Guid organizerId)
        {
            var page = await _context.WishPages.AsNoTracking().FirstOrDefaultAsync(p => p.OrganizerId == organizerId);
            var wishes = await _context.Wishes.AsNoTracking()
                .Where(w => w.OrganizerId == organizerId)
                .OrderByDescending(w => w.CreatedAt)
                .ToListAsync();
            return new MyWishesDto(
                page == null ? null : Map(page),
                wishes.Select(w => new WishDto(w.Id, w.AuthorName, w.Message, WishAlerts.Detect(w.Message), w.CreatedAt)).ToList());
        }

        public async Task<WishPageDto> CreatePageAsync(CreateWishPageDto dto, Guid organizerId)
        {
            var page = await _context.WishPages.FirstOrDefaultAsync(p => p.OrganizerId == organizerId);
            if (page != null)
                return Map(page);

            await EmailVerificationGuard.EnsureAsync(_context, organizerId);
            var name = dto.DisplayName.Trim();
            // Le nom s'affiche en public et dans l'aperçu WhatsApp du lien.
            if (WishAlerts.Detect(name) != null)
                throw new InvalidOperationException("Choisis un prénom, sans lien ni numéro.");

            page = new WishPage
            {
                OrganizerId = organizerId,
                // Suffixe aléatoire : deux personnes du même prénom ne reçoivent pas les vœux
                // l'une de l'autre, et l'adresse ne se devine pas.
                Slug = $"{SlugGenerator.Slugify(name)}-{Guid.NewGuid().ToString("N")[..6]}",
                DisplayName = name,
                CreatedAt = DateTimeOffset.UtcNow,
            };
            _context.WishPages.Add(page);
            await _context.SaveChangesAsync();
            return Map(page);
        }

        public async Task<WishPageDto> SetOpenAsync(bool isOpen, Guid organizerId)
        {
            var page = await _context.WishPages.FirstOrDefaultAsync(p => p.OrganizerId == organizerId)
                ?? throw new KeyNotFoundException("Lien de vœux introuvable.");
            page.IsOpen = isOpen;
            await _context.SaveChangesAsync();
            return Map(page);
        }

        public async Task<bool> DeleteAsync(Guid id, Guid organizerId)
        {
            var wish = await _context.Wishes.FirstOrDefaultAsync(w => w.Id == id && w.OrganizerId == organizerId);
            if (wish == null)
                return false;
            _context.Wishes.Remove(wish);
            await _context.SaveChangesAsync();
            return true;
        }

        public async Task<PublicWishPageDto?> GetPublicAsync(string slug)
        {
            var page = await FindOpenPageAsync(slug);
            return page == null ? null : new PublicWishPageDto(page.DisplayName);
        }

        public async Task<bool> CreatePublicAsync(string slug, CreateWishDto dto)
        {
            var page = await FindOpenPageAsync(slug);
            if (page == null)
                return false;
            if (await _context.Wishes.IgnoreQueryFilters().CountAsync(w => w.OrganizerId == page.OrganizerId) >= MaxWishes)
                throw new InvalidOperationException("Cette boîte à vœux est pleine.");

            _context.Wishes.Add(new Wish
            {
                Id = Guid.NewGuid(),
                OrganizerId = page.OrganizerId,
                AuthorName = string.IsNullOrWhiteSpace(dto.AuthorName) ? null : dto.AuthorName.Trim(),
                Message = dto.Message.Trim(),
                CreatedAt = DateTimeOffset.UtcNow,
            });
            await _context.SaveChangesAsync();
            return true;
        }

        // Requête anonyme : filtres organisateur ignorés ; lien ouvert et compte actif seulement.
        private Task<WishPage?> FindOpenPageAsync(string slug) =>
            _context.WishPages.IgnoreQueryFilters().AsNoTracking()
                .FirstOrDefaultAsync(p => p.Slug == slug && p.IsOpen
                    && _context.Organizers.Any(o => o.Id == p.OrganizerId && o.IsActive));

        private static WishPageDto Map(WishPage page) => new(page.Slug, page.DisplayName, page.IsOpen);
    }
}
