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
        private readonly WishService _service;

        public WishesController(WishService service)
        {
            _service = service;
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
        public async Task<IActionResult> CreatePublic(string slug, [FromBody] CreateWishDto dto)
        {
            return await _service.CreatePublicAsync(slug, dto) ? Accepted() : NotFound();
        }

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
            return Ok(await _service.SetOpenAsync(dto.IsOpen!.Value, organizerId));
        }

        [HttpDelete("{id:guid}")]
        public async Task<IActionResult> Delete(Guid id)
        {
            if (!TryGetOrganizerId(out var organizerId))
                return Unauthorized();
            return await _service.DeleteAsync(id, organizerId) ? NoContent() : NotFound();
        }

        private bool TryGetOrganizerId(out Guid organizerId)
        {
            organizerId = Guid.Empty;
            return User.FindFirst("type")?.Value == "organizer"
                && Guid.TryParse(User.FindFirst(ClaimTypes.NameIdentifier)?.Value, out organizerId);
        }
    }
}
