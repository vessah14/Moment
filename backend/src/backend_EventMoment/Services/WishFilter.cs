using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace backend_EventMoment.Services
{
    // Vœu envoyé par lien, souvent anonyme : contacts et insultes sont refusés à l'envoi.
    // Wishes:BlockedWords (séparés par des virgules) complète la liste sans toucher au code.
    public static class WishFilter
    {
        public const string ContactMessage = "Les liens, numéros de téléphone et e-mails ne sont pas acceptés.";
        public const string RefusedMessage = "Ce message ne passe pas : ici, on n'envoie que de bonnes ondes 🎄";

        private static readonly Regex Email = new(@"@\w", RegexOptions.Compiled);
        // « 2026-2027 » ou « 25-12-2026 » ne sont pas des numéros de téléphone.
        private static readonly Regex Year = new(@"\b20[23]\d\b", RegexOptions.Compiled);
        private static readonly Regex NotLetters = new(@"[^a-z]+", RegexOptions.Compiled);

        private static readonly string[] Words =
        {
            "connard", "connasse", "salope", "salaud", "pute", "putain", "encule", "enculer", "batard", "fdp", "ntm",
            "nique", "niquer", "pd", "pede", "tapette", "gouine", "bouffon", "abruti", "debile", "mongol", "cretin",
            "imbecile", "idiot", "con", "conne", "merde", "chienne", "grosse vache", "tchip", "mbout", "mougou",
            "bordel", "suicide", "va crever", "je vais te tuer", "va mourir", "sorcier", "sorciere", "fuck", "shit", "bitch",
        };

        // Message de refus, ou null si le texte peut partir.
        public static string? Check(string? text, string? extraWords = null)
        {
            if (string.IsNullOrWhiteSpace(text)) return null;
            if (Email.IsMatch(text) || WishAlerts.Detect(Year.Replace(text, " ")) is WishAlerts.Phone or WishAlerts.Link)
                return ContactMessage;
            var plain = Normalize(text);
            var extra = (extraWords ?? "").Split(',').Select(w => Normalize(w).Trim()).Where(w => w.Length > 0);
            return Words.Concat(extra).Any(w => plain.Contains($" {w} ") || plain.Contains($" {w}s ") || plain.Contains($" {w}es "))
                ? RefusedMessage
                : null;
        }

        // Sans accents ni majuscules ; « c0nn4rd » se lit « connard ».
        private static string Normalize(string text)
        {
            var builder = new StringBuilder(text.Length + 2).Append(' ');
            foreach (var c in text.ToLowerInvariant().Normalize(NormalizationForm.FormD))
                if (CharUnicodeInfo.GetUnicodeCategory(c) != UnicodeCategory.NonSpacingMark)
                    builder.Append(c switch { '0' => 'o', '1' => 'i', '3' => 'e', '4' => 'a', '5' or '$' => 's', _ => c });
            return NotLetters.Replace(builder.Append(' ').ToString(), " ");
        }
    }
}
