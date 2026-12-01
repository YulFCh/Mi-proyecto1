
using System.Net;
using System.Net.Http.Json;
using Proyecto1.Services.Interfaces;

namespace Proyecto1.Services
{
    public class ApiClientService : IApiClientService
    {
        private readonly HttpClient _httpClient;

        // =====================================================
        // CONTROL CENTRALIZADO DE DISPONIBILIDAD
        // =====================================================

        private static readonly SemaphoreSlim _healthLock = new(1, 1);

        private static DateTimeOffset _apiDisponibleHasta =
            DateTimeOffset.MinValue;

        private static readonly TimeSpan CacheDisponibilidad =
            TimeSpan.FromSeconds(60);

        private const int MaxIntentos = 8;

        private const int EsperaEntreIntentos = 5;

        public ApiClientService(
            HttpClient httpClient,
            IConfiguration configuration)
        {
            _httpClient = httpClient;

            string? apiKey = configuration["ApiSettings:ApiKey"];

            if (string.IsNullOrWhiteSpace(apiKey))
            {
                throw new InvalidOperationException(
                    "No se ha configurado el token de acceso a la API."
                );
            }

            _httpClient.DefaultRequestHeaders.TryAddWithoutValidation(
                "X-API-KEY", apiKey);
        }

        // =====================================================
        // VERIFICAR Y DESPERTAR LA API
        // =====================================================

        private async Task AsegurarApiDisponibleAsync(
            CancellationToken cancellationToken)
        {
            await _healthLock.WaitAsync(cancellationToken);

            try
            {
                // Si ya comprobamos que está activa recientemente,
                // no necesitamos realizar otra petición de salud.

                if (DateTimeOffset.UtcNow < _apiDisponibleHasta)
                {
                    return;
                }

                Exception? ultimoError = null;

                for (int intento = 1; intento <= MaxIntentos; intento++)
                {
                    HttpResponseMessage? response = null;

                    try
                    {
                        response = await _httpClient.GetAsync(
                            "swagger/index.html",
                            HttpCompletionOption.ResponseHeadersRead,
                            cancellationToken
                        );
                    }
                    catch (OperationCanceledException)
                        when (cancellationToken.IsCancellationRequested)
                    {
                        throw;
                    }
                    catch (Exception ex) when (
                        ex is HttpRequestException ||
                        ex is OperationCanceledException)
                    {
                        ultimoError = ex;
                    }

                    if (response != null)
                    {
                        using (response)
                        {
                            if (response.IsSuccessStatusCode)
                            {
                                _apiDisponibleHasta =
                                    DateTimeOffset.UtcNow.Add(
                                        CacheDisponibilidad
                                    );

                                return;
                            }

                            var status = response.StatusCode;

                            // Errores de configuración o autenticación:
                            // no tiene sentido seguir intentando.

                            if ((int)status >= 400 &&
                                (int)status < 500 &&
                                status != HttpStatusCode.RequestTimeout &&
                                (int)status != 429)
                            {
                                throw new HttpRequestException(
                                    $"La API respondió con HTTP {(int)status}.",
                                    null,
                                    status
                                );
                            }

                            ultimoError = new HttpRequestException(
                                $"La API respondió con HTTP {(int)status}."
                            );
                        }
                    }

                    if (intento < MaxIntentos)
                    {
                        await Task.Delay(
                            TimeSpan.FromSeconds(EsperaEntreIntentos),
                            cancellationToken
                        );
                    }
                }

                throw new HttpRequestException(
                    "No fue posible despertar la API después de varios intentos.",
                    ultimoError
                );
            }
            finally
            {
                _healthLock.Release();
            }
        }

        // =====================================================
        // GET
        // =====================================================

        public async Task<HttpResponseMessage> GetAsync(
            string endpoint,
            CancellationToken cancellationToken = default)
        {
            ValidarEndpoint(endpoint);

            await AsegurarApiDisponibleAsync(cancellationToken);

            return await _httpClient.GetAsync(
                endpoint,
                cancellationToken
            );
        }

        // =====================================================
        // POST
        // =====================================================

        public async Task<HttpResponseMessage> PostAsync<T>(
            string endpoint,
            T data,
            CancellationToken cancellationToken = default)
        {
            ValidarEndpoint(endpoint);

            await AsegurarApiDisponibleAsync(cancellationToken);

            return await _httpClient.PostAsJsonAsync(
                endpoint,
                data,
                cancellationToken
            );
        }

        // =====================================================
        // PUT
        // =====================================================

        public async Task<HttpResponseMessage> PutAsync<T>(
            string endpoint,
            T data,
            CancellationToken cancellationToken = default)
        {
            ValidarEndpoint(endpoint);

            await AsegurarApiDisponibleAsync(cancellationToken);

            return await _httpClient.PutAsJsonAsync(
                endpoint,
                data,
                cancellationToken
            );
        }

        // =====================================================
        // DELETE
        // =====================================================

        public async Task<HttpResponseMessage> DeleteAsync(
            string endpoint,
            CancellationToken cancellationToken = default)
        {
            ValidarEndpoint(endpoint);

            await AsegurarApiDisponibleAsync(cancellationToken);

            return await _httpClient.DeleteAsync(
                endpoint,
                cancellationToken
            );
        }

        // =====================================================
        // PATCH
        // =====================================================

        public async Task<HttpResponseMessage> PatchAsync<T>(
            string endpoint,
            T data,
            CancellationToken cancellationToken = default)
        {
            ValidarEndpoint(endpoint);

            await AsegurarApiDisponibleAsync(cancellationToken);

            using var request = new HttpRequestMessage(
                HttpMethod.Patch,
                endpoint
            )
            {
                Content = JsonContent.Create(data)
            };

            return await _httpClient.SendAsync(
                request,
                cancellationToken
            );
        }

        // =====================================================
        // VALIDAR ENDPOINT
        // =====================================================

        private static void ValidarEndpoint(string endpoint)
        {
            if (string.IsNullOrWhiteSpace(endpoint))
            {
                throw new ArgumentException(
                    "El endpoint no puede estar vacío."
                );
            }

            if (Uri.TryCreate(endpoint, UriKind.Absolute, out _))
            {
                throw new ArgumentException(
                    "Solo se permiten endpoints relativos."
                );
            }
        }
    }
}
