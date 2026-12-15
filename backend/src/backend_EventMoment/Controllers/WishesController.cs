using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using backend_EventMoment.Dtos;
using backend_EventMoment.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace backend_EventMoment.Controllers
{
    [ApiController]
    [Route("api/wishes")]
    [Authorize]
    public class WishesController : ControllerBase
    {
        private const long MaxImageSizeBytes = 5 * 1024 * 1024;

        private readonly WishService _service;
        private readonly IConfiguration _config;

        public WishesController(WishService service, IConfiguration config)
        {
            _service = service;
            _config = config;
        }

        [HttpGet("~/api/public/wishes/{slug}")]
        [AllowAnonymous]
        [EnableRateLimiting("public-browse")]
        public async Task<IActionResult> GetPublic(string slug)
        {
            var page = await _service.GetPublicAsync(slug);
            return page == null ? NotFound() : Ok(page);
        }

        [HttpPost("~/api/public/wishes/{slug}")]
        [AllowAnonymous]
        [EnableRateLimiting("public-write")]
        public async Task<IActionResult> CreatePublic(string slug, [FromBody] CreateWishDto dto,
            [FromHeader(Name = "X-Device-Id"), MaxLength(64)] string? device)
        {
            var sent = await _service.CreatePublicAsync(slug, dto, device, ClientAddress.Get(HttpContext, _config));
            return sent == null ? NotFound() : Accepted(sent);
        }

        [HttpGet("~/api/public/wishes/available/{slug}")]
        [AllowAnonymous]
        [EnableRateLimiting("public-read")]
        public async Task<IActionResult> CheckSlug(string slug) => Ok(await _service.CheckSlugAsync(slug));

        // « Mes vœux envoyés » : jetons gardés sur le téléphone de l'expéditeur.
        [HttpPost("~/api/public/wishes/status")]
        [AllowAnonymous]
        [EnableRateLimiting("public-read")]
        public async Task<IActionResult> GetStatuses([FromBody] WishStatusQueryDto dto) => Ok(await _service.GetStatusesAsync(dto.Tokens));

        [HttpPost("~/api/public/wishes/unsubscribe")]
        [AllowAnonymous]
        [EnableRateLimiting("public-write")]
        public async Task<IActionResult> Unsubscribe([FromBody] WishTokenDto dto) =>
            await _service.UnsubscribeAsync(dto.Token) ? NoContent() : NotFound();

        [HttpPost("~/api/public/wishes/{slug}/report")]
        [AllowAnonymous]
        [EnableRateLimiting("public-report")]
        public async Task<IActionResult> ReportPage(string slug) =>
            await _service.ReportPageAsync(slug, ClientAddress.Get(HttpContext, _config)) ? NoContent() : NotFound();

        [HttpGet]
        public async Task<IActionResult> GetMine()
        {
            if (!TryGetOrganizerId(out var organizerId))
                return Unauthorized();
            return Ok(await _service.GetMineAsync(organizerId));
        }

        [HttpPost("page")]
        public async Task<IActionResult> CreatePage([FromBody] CreateWishPageDto dto)
        {
            if (!TryGetOrganizerId(out var organizerId))
                return Unauthorized();
            return Ok(await _service.CreatePageAsync(dto, organizerId));
        }

        [HttpPut("page")]
        public async Task<IActionResult> UpdatePage([FromBody] UpdateWishPageDto dto)
        {
            if (!TryGetOrganizerId(out var organizerId))
                return Unauthorized();
            return Ok(await _service.UpdatePageAsync(dto, organizerId));
        }

        [HttpPost("page/logo")]
        [RequestSizeLimit(MaxImageSizeBytes + 64 * 1024)]
        [EnableRateLimiting("public-write")]
        public Task<IActionResult> UpdateLogo(IFormFile file) =>
            OnImage(file, ImageOptimizer.MaxSide(UploadFolder.Avatars), _service.UpdateLogoAsync);

        // Photo des vœux du propriétaire.
        [HttpPost("page/photo")]
        [RequestSizeLimit(MaxImageSizeBytes + 64 * 1024)]
        [EnableRateLimiting("public-write")]
        public Task<IActionResult> UpdatePhoto(IFormFile file) =>
            OnImage(file, ImageOptimizer.MaxSide(UploadFolder.Blocks), _service.UpdatePhotoAsync);

        [HttpDelete("page/photo")]
        public async Task<IActionResult> DeletePhoto()
        {
            if (!TryGetOrganizerId(out var organizerId))
                return Unauthorized();
            return Ok(await _service.DeletePhotoAsync(organizerId));
        }

        private async Task<IActionResult> OnImage(IFormFile file, int maxSide, Func<IFormFile, string, Guid, Task<WishPageDto>> save)
        {
            if (!TryGetOrganizerId(out var organizerId))
                return Unauthorized();
            if (file.Length > MaxImageSizeBytes)
                return BadRequest(new { error = "L'image ne peut pas dépasser 5 Mo." });
            var extension = Path.GetExtension(file.FileName).ToLowerInvariant();
            if (extension is not (".jpg" or ".jpeg" or ".png" or ".webp"))
                return BadRequest(new { error = "Format non supporté (JPG, PNG, WebP uniquement)." });
            if (!await ImageFileValidator.HasValidSignatureAsync(file, extension))
                return BadRequest(new { error = "Le contenu du fichier ne correspond pas à une image valide." });
            (file, extension) = await ImageOptimizer.PrepareAsync(file, extension, maxSide);
            return Ok(await save(file, extension, organizerId));
        }

        [HttpDelete("{id:guid}")]
        public Task<IActionResult> Delete(Guid id) => OnWish(id, _service.DeleteAsync);

        [HttpPost("{id:guid}/read")]
        public Task<IActionResult> MarkRead(Guid id) => OnWish(id, _service.MarkReadAsync);

        [HttpPost("{id:guid}/thank")]
        public Task<IActionResult> Thank(Guid id) => OnWish(id, _service.ThankAsync);

        [HttpPost("{id:guid}/block")]
        public Task<IActionResult> Block(Guid id) => OnWish(id, _service.BlockAsync);

        [HttpPost("{id:guid}/report")]
        public Task<IActionResult> Report(Guid id) => OnWish(id, _service.ReportWishAsync);

        [HttpPost("orders")]
        public async Task<IActionResult> OrderPrint([FromBody] CreateWishPrintOrderDto dto)
        {
            if (!TryGetOrganizerId(out var organizerId))
                return Unauthorized();
            return Ok(await _service.OrderPrintAsync(dto, organizerId));
        }

        private async Task<IActionResult> OnWish(Guid id, Func<Guid, Guid, Task<bool>> action)
        {
            if (!TryGetOrganizerId(out var organizerId))
                return Unauthorized();
            return await action(id, organizerId) ? NoContent() : NotFound();
        }

        private bool TryGetOrganizerId(out Guid organizerId)
        {
            organizerId = Guid.Empty;
            return User.FindFirst("type")?.Value == "organizer"
                && Guid.TryParse(User.FindFirst(ClaimTypes.NameIdentifier)?.Value, out organizerId);
        }
    }
}
