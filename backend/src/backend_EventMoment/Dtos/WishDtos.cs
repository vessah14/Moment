using System.ComponentModel.DataAnnotations;

namespace backend_EventMoment.Dtos
{
    public class CreateWishPageDto
    {
        [Required(ErrorMessage = "Indique ton prénom."), MaxLength(40)]
        public string DisplayName { get; set; } = string.Empty;
    }

    public class UpdateWishPageDto
    {
        [Required]
        public bool? IsOpen { get; set; }
    }

    public class CreateWishDto
    {
        [MaxLength(60)]
        public string? AuthorName { get; set; }

        [Required(ErrorMessage = "Écris ton vœu avant de l'envoyer."), MaxLength(1000)]
        public string Message { get; set; } = string.Empty;
    }

    public record WishPageDto(string Slug, string DisplayName, bool IsOpen);

    public record PublicWishPageDto(string DisplayName);

    // Alert : même contrôle que le livre d'or (numéro, lien, mot signalé).
    public record WishDto(Guid Id, string? AuthorName, string Message, string? Alert, DateTimeOffset CreatedAt);

    public record MyWishesDto(WishPageDto? Page, List<WishDto> Wishes);
}
