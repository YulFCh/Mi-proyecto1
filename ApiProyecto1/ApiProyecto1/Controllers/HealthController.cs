
using Microsoft.AspNetCore.Mvc;

namespace ApiProyecto1.Controllers
{
    [ApiController]
    [Route("api/health")]
    public class HealthController : ControllerBase
    {
        [HttpGet]
        public IActionResult Verificar()
        {
            return Ok(new
            {
                estado = "activo",
                mensaje = "API disponible"
            });
        }
    }
}
