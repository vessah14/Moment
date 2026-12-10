using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace backend_EventMoment.Models
{
    // Lien de vœux d'un compte (/voeux/{slug}) : un seul par organisateur.
    [Table("wish_pages")]
    public class WishPage
    {
        [Key]
        [DatabaseGenerated(DatabaseGeneratedOption.None)]
        [Column("organizer_id")]
        public Guid OrganizerId { get; set; }

        [Required, MaxLength(80)]
        [Column("slug")]
        public string Slug { get; set; } = string.Empty;

        [Required, MaxLength(40)]
        [Column("display_name")]
        public string DisplayName { get; set; } = string.Empty;

        [Column("is_open")]
        public bool IsOpen { get; set; } = true;

        [Column("created_at")]
        public DateTimeOffset CreatedAt { get; set; }
    }

    // Vœu reçu : lu seulement par le propriétaire du lien, jamais affiché en public.
    [Table("wishes")]
    public class Wish
    {
        [Key]
        [Column("id")]
        public Guid Id { get; set; }

        [Column("organizer_id")]
        public Guid OrganizerId { get; set; }

        // null : vœu anonyme.
        [MaxLength(60)]
        [Column("author_name")]
        public string? AuthorName { get; set; }

        [Required, MaxLength(1000)]
        [Column("message")]
        public string Message { get; set; } = string.Empty;

        [Column("created_at")]
        public DateTimeOffset CreatedAt { get; set; }
    }
}
