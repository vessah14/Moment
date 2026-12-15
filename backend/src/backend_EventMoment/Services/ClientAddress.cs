namespace backend_EventMoment.Services
{
    // Adresse du visiteur derrière le proxy (voir Proxy:ClientIpHeader dans Program.cs).
    public static class ClientAddress
    {
        public static string Get(HttpContext context, IConfiguration config)
        {
            var header = config["Proxy:ClientIpHeader"];
            if (!string.IsNullOrWhiteSpace(header)
                && System.Net.IPAddress.TryParse(context.Request.Headers[header].ToString().Trim(), out var fromHeader))
                return fromHeader.ToString();
            return context.Connection.RemoteIpAddress?.ToString() ?? "unknown";
        }

        // Adresse interne : c'est celle du proxy (Proxy:ClientIpHeader non réglé), donc la même
        // pour tous les visiteurs. Elle ne doit pas servir à les compter un par un.
        public static bool IsInternal(string? address)
        {
            if (!System.Net.IPAddress.TryParse(address, out var ip))
                return true;
            if (ip.IsIPv4MappedToIPv6)
                ip = ip.MapToIPv4();
            if (System.Net.IPAddress.IsLoopback(ip))
                return true;
            var b = ip.GetAddressBytes();
            return b.Length == 16
                ? ip.IsIPv6LinkLocal || ip.IsIPv6UniqueLocal
                : b[0] == 10 || (b[0] == 172 && b[1] is >= 16 and <= 31) || (b[0] == 192 && b[1] == 168)
                    || (b[0] == 100 && b[1] is >= 64 and <= 127);
        }
    }
}
