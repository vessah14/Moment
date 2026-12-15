using System.ComponentModel.DataAnnotations;

namespace backend_EventMoment.Dtos
{
    public class CreateWishPageDto
    {
        [Required(ErrorMessage = "Indique ton prénom."), MaxLength(40)]
        public string DisplayName { get; set; } = string.Empty;

        // Adresse choisie (/v/{slug}) ; absente : tirée du prénom.
        [MaxLength(20)]
        public string? Slug { get; set; }

        [RegularExpression("^(noel|nouvel_an)$")]
        public string? Theme { get; set; }

        // Lien d'entreprise (logo envoyé ensuite) ; Color n'est gardée que dans ce cas.
        public bool IsBusiness { get; set; }

        [RegularExpression("^#[0-9A-Fa-f]{6}$")]
        public string? Color { get; set; }
    }

    // Champs absents : inchangés.
    public class UpdateWishPageDto
    {
        public bool? IsOpen { get; set; }

        public bool? EmailAlerts { get; set; }

        [RegularExpression("^(noel|nouvel_an)$")]
        public string? Theme { get; set; }

        [RegularExpression("^#[0-9A-Fa-f]{6}$")]
        public string? Color { get; set; }

        // Vide : les vœux du propriétaire et leur photo sont retirés.
        [MaxLength(400, ErrorMessage = "Ton message doit faire au plus 400 caractères.")]
        public string? Greeting { get; set; }
    }

    public class CreateWishDto
    {
        [MaxLength(24, ErrorMessage = "Ton prénom doit faire au plus 24 caractères.")]
        public string? AuthorName { get; set; }

        [Required(ErrorMessage = "Écris ton vœu avant de l'envoyer.")]
        [MinLength(3, ErrorMessage = "Écris quelques mots pour ton vœu.")]
        [MaxLength(250, ErrorMessage = "Ton vœu doit faire au plus 250 caractères.")]
        public string Message { get; set; } = string.Empty;
    }

    public class WishStatusQueryDto
    {
        [Required, MaxLength(50)]
        public List<string> Tokens { get; set; } = new();
    }

    public class WishTokenDto
    {
        [Required, MaxLength(200)]
        public string Token { get; set; } = string.Empty;
    }

    public class CreateWishPrintOrderDto
    {
        [Required, RegularExpression("^(album|cadre_nfc|tasse)$")]
        public string Product { get; set; } = string.Empty;

        [Required, MinLength(1, ErrorMessage = "Choisis au moins un vœu."), MaxLength(30, ErrorMessage = "Choisis 30 vœux au maximum.")]
        public List<Guid> WishIds { get; set; } = new();

        [Required(ErrorMessage = "Indique ton numéro WhatsApp."), MaxLength(24)]
        [RegularExpression(@"^\+?[\d\s.\-]{8,}$", ErrorMessage = "Indique un numéro WhatsApp valide.")]
        public string Phone { get; set; } = string.Empty;

        [Required(ErrorMessage = "Indique ta ville."), MaxLength(60)]
        public string City { get; set; } = string.Empty;
    }

    public record WishPageDto(string Slug, string DisplayName, bool IsOpen, string Theme, bool EmailAlerts, bool IsSuspended,
        bool IsBusiness, string? LogoUrl, string? Color, string? Greeting, string? GreetingPhotoUrl);

    // Rien sur les vœux reçus, pas même leur nombre : ils sont au propriétaire seul.
    public record PublicWishPageDto(string Slug, string DisplayName, string Theme,
        bool IsBusiness, string? LogoUrl, string? Color, string? Greeting, string? GreetingPhotoUrl);

    public record WishDto(Guid Id, string? AuthorName, string Message, bool IsRead, bool IsThanked, bool IsReported, DateTimeOffset CreatedAt);

    public record MyWishesDto(WishPageDto? Page, List<WishDto> Wishes);

    // Jeton remis à l'expéditeur pour suivre son vœu.
    public record SentWishDto(string Token);

    public record WishStatusDto(string Token, bool IsRead, bool IsThanked);

    public record WishSlugAvailabilityDto(bool Available, string? Reason);

    public record WishPrintOrderDto(string Number);
}
