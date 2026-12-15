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

        [Required, MaxLength(12)]
        [Column("theme")]
        public string Theme { get; set; } = WishTheme.Noel;

        [Column("email_alerts")]
        public bool EmailAlerts { get; set; } = true;

        // Vérifié à l'écriture : deux instances de l'API n'envoient pas la même alerte.
        [ConcurrencyCheck]
        [Column("last_alert_at")]
        public DateTimeOffset? LastAlertAt { get; set; }

        // Retiré après plusieurs signalements, en attendant la vérification de l'équipe.
        [Column("suspended_at")]
        public DateTimeOffset? SuspendedAt { get; set; }

        // Lien d'entreprise : vouvoiement, logo et couleur de la marque.
        [Column("is_business")]
        public bool IsBusiness { get; set; }

        [Column("logo_url")]
        public string? LogoUrl { get; set; }

        [MaxLength(7)]
        [Column("color")]
        public string? Color { get; set; }

        // Vœux du propriétaire à ses proches, en haut de la page publique.
        [MaxLength(400)]
        [Column("greeting")]
        public string? Greeting { get; set; }

        [Column("greeting_photo_url")]
        public string? GreetingPhotoUrl { get; set; }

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

        [Column("is_read")]
        public bool IsRead { get; set; }

        [Column("thanked_at")]
        public DateTimeOffset? ThankedAt { get; set; }

        [Column("reported_at")]
        public DateTimeOffset? ReportedAt { get; set; }

        // Empreintes de l'expéditeur : jamais renvoyées au propriétaire, effacées après 90 jours.
        [MaxLength(64)]
        [Column("device_hash")]
        public string? DeviceHash { get; set; }

        [MaxLength(64)]
        [Column("ip_hash")]
        public string? IpHash { get; set; }

        // Empreinte du jeton gardé sur le téléphone de l'expéditeur (« Mes vœux envoyés »).
        [MaxLength(64)]
        [Column("track_hash")]
        public string? TrackHash { get; set; }

        [Column("created_at")]
        public DateTimeOffset CreatedAt { get; set; }
    }

    public static class WishTheme
    {
        public const string Noel = "noel";
        public const string NouvelAn = "nouvel_an";
    }

    [Table("wish_blocks")]
    public class WishBlock
    {
        [Column("organizer_id")]
        public Guid OrganizerId { get; set; }

        [MaxLength(64)]
        [Column("device_hash")]
        public string DeviceHash { get; set; } = string.Empty;

        [Column("created_at")]
        public DateTimeOffset CreatedAt { get; set; }
    }

    [Table("wish_page_reports")]
    public class WishPageReport
    {
        [Column("organizer_id")]
        public Guid OrganizerId { get; set; }

        [MaxLength(64)]
        [Column("reporter_hash")]
        public string ReporterHash { get; set; } = string.Empty;

        [Column("created_at")]
        public DateTimeOffset CreatedAt { get; set; }
    }

    // Demande de devis d'impression : l'équipe répond sur WhatsApp.
    [Table("wish_print_orders")]
    public class WishPrintOrder
    {
        [Key]
        [Column("id")]
        public Guid Id { get; set; }

        [Column("organizer_id")]
        public Guid OrganizerId { get; set; }

        [Required, MaxLength(12)]
        [Column("number")]
        public string Number { get; set; } = string.Empty;

        [Required, MaxLength(20)]
        [Column("product")]
        public string Product { get; set; } = string.Empty;

        // Copie des vœux choisis : la demande survit à leur suppression.
        [Required]
        [Column("wishes_text")]
        public string WishesText { get; set; } = string.Empty;

        [Required, MaxLength(24)]
        [Column("phone")]
        public string Phone { get; set; } = string.Empty;

        [Required, MaxLength(60)]
        [Column("city")]
        public string City { get; set; } = string.Empty;

        [Column("created_at")]
        public DateTimeOffset CreatedAt { get; set; }
    }
}
