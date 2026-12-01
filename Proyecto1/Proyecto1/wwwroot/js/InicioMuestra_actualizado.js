
let imagenesZoom = [];
let indexZoom = 0;

let imagenesAgregar = [];
let imagenesEditar = [];
let indiceArrastrado = null;

let mostrarPreciosGeneral = true;

// Variable global para controlar la cantidad en el modal de zoom
let cantidadActualZoom = 1;

const mostrarBotonesGestion =
    document.getElementById("configVista")?.dataset.vista === "catalogos";

// Obtiene las imágenes de una variante, ordenadas y compatibles con la API nueva.
function obtenerImagenesVariante(variante) {
    const imagenes = variante?.imagenes || variante?.Imagenes || [];
    return imagenes.slice().sort((a, b) =>
        (a.ordenImagen ?? a.OrdenImagen ?? 0) -
        (b.ordenImagen ?? b.OrdenImagen ?? 0)
    );
}

function obtenerUrlsVariante(variante) {
    return obtenerImagenesVariante(variante)
        .map(imagen => imagen.urlImagen ?? imagen.UrlImagen ?? imagen)
        .filter(Boolean);
}

// Mantiene funcionando las partes visuales existentes que todavía leen url_Equipo/url1...
function adaptarImagenesParaVista(variante) {
    const urls = obtenerUrlsVariante(variante);
    variante.url_Equipo = urls[0] || null;
    variante.url1 = urls[1] || null;
    variante.url2 = urls[2] || null;
    variante.url3 = urls[3] || null;
    return variante;
}

function changeImage(element, targetId) {
    document.getElementById(targetId).src = element.src;

    element.parentNode.querySelectorAll('.thumbnail-image')
        .forEach(img => img.classList.remove('active-thumb'));

    element.classList.add('active-thumb');
}

document.addEventListener("DOMContentLoaded", function () {
    const inputFile = document.getElementById("fileImage");
    if (inputFile) {
        inputFile.addEventListener("change", function () {
            const files = this.files;
            for (let file of files) {
                const reader = new FileReader();
                reader.onload = function (e) {
                    imagenesAgregar.push(e.target.result);
                    renderPreview("previewContainer", imagenesAgregar);
                };
                reader.readAsDataURL(file);
            }
            this.value = "";
        });
    }

    const inputEditar = document.getElementById("editar_fileImage");
    if (inputEditar) {
        inputEditar.addEventListener("change", function () {
            const files = this.files;
            for (let file of files) {
                const reader = new FileReader();
                reader.onload = function (e) {
                    imagenesEditar.push(e.target.result);
                    renderPreview("editar_previewContainer", imagenesEditar);
                };
                reader.readAsDataURL(file);
            }
            this.value = "";
        });
    }

    // --- LÓGICA DE CÁLCULO AUTOMÁTICO DE DESCUENTOS ---
    const precioAntesInput = document.getElementById("precioAntes");
    const descuentoInput = document.getElementById("descuento");
    const precioActualInput = document.getElementById("precio");

    function calcularPrecioActual() {
        const precioAntes = parseFloat(precioAntesInput.value) || 0;
        const descuento = parseFloat(descuentoInput.value) || 0;

        if (descuento > 0 && precioAntes > 0) {
            const resultado = precioAntes - (precioAntes * (descuento / 100));
            precioActualInput.value = resultado.toFixed(2);
        } else {
            precioActualInput.value = precioAntes > 0 ? precioAntes.toFixed(2) : "";
        }
    }

    if (precioAntesInput && descuentoInput) {
        precioAntesInput.addEventListener("input", calcularPrecioActual);
        descuentoInput.addEventListener("input", calcularPrecioActual);
    }

    const editarPrecioAntesInput = document.getElementById("editar_precioAntes");
    const editarDescuentoInput = document.getElementById("editar_descuento");
    const editarPrecioActualInput = document.getElementById("editar_precio");

    function calcularPrecioActualEditar() {
        const precioAntes = parseFloat(editarPrecioAntesInput.value) || 0;
        const descuento = parseFloat(editarDescuentoInput.value) || 0;

        if (descuento > 0 && precioAntes > 0) {
            const resultado = precioAntes - (precioAntes * (descuento / 100));
            editarPrecioActualInput.value = resultado.toFixed(2);
        } else {
            editarPrecioActualInput.value = precioAntes > 0 ? precioAntes.toFixed(2) : "";
        }
    }

    if (editarPrecioAntesInput && editarDescuentoInput) {
        editarPrecioAntesInput.addEventListener("input", calcularPrecioActualEditar);
        editarDescuentoInput.addEventListener("input", calcularPrecioActualEditar);
    }


    cargarProductos().then(() => {

        const coincidencia = window.location.pathname.match(
            /^\/Producto\/Detalle\/(\d+)(?:\/([^/]+))?\/?$/
        );

        const parametros = new URLSearchParams(window.location.search);

        const idURL = coincidencia
            ? parseInt(coincidencia[1], 10)
            : parseInt(parametros.get("productoId"), 10);

        const slugURL = coincidencia?.[2] || "";

        if (!Number.isInteger(idURL) || idURL <= 0) {
            return;
        }

        // Buscar el producto principal o una de sus variantes
        const producto = window.productosAgrupados?.find(p => {
            const variantes = p.variantes || p.Variantes || [];

            return Number(p.id) === idURL ||
                variantes.some(v => Number(v.id) === idURL);
        });

        if (!producto) {
            console.error("No se encontró el producto o variante:", idURL);
            return;
        }

        const variantes = producto.variantes || producto.Variantes || [];

        // Primero identificar la variante por el ID de la URL
        let varianteIndex = variantes.findIndex(
            v => Number(v.id) === idURL
        );

        // Si no coincide el ID, intentar identificarla por el slug
        if (varianteIndex === -1 && slugURL) {
            varianteIndex = variantes.findIndex(
                v => generarSlugProducto(producto, v) === slugURL
            );
        }

        // Preparar la tarjeta con la variante correcta
        const card = document.getElementById(`producto-${producto.id}`);

        if (card && varianteIndex !== -1) {
            card.dataset.varianteIndex = String(varianteIndex);
            card.dataset.imagenIndex = "0";

            // Actualizar visualmente la tarjeta y sus datos
            seleccionarColorProducto(producto.id, varianteIndex);
        }

        // Abrir el modal del producto principal
        abrirZoomProductoSeleccionado(producto.id);
    });


    // --- CAPTURA DE CLICS EN "AGREGAR AL CARRITO" (Tarjetas y Modales) ---
    document.addEventListener("click", function (e) {
        const boton = e.target.closest(".btn-agregar-carrito");
        if (boton) {
            const id = parseInt(boton.getAttribute("data-id"));
            const nombre = boton.getAttribute("data-nombre");
            const precio = parseFloat(boton.getAttribute("data-precio"));
            const imagenes = JSON.parse(boton.getAttribute("data-imagenes") || "[]");

            let cantidad = 1;
            if (boton.id === "zoom-btn-agregar") {
                cantidad = cantidadActualZoom;
                $('#modalZoom').modal('hide');
            } else {
                const display = document.getElementById(`cant-display-${id}`);
                cantidad = display ? parseInt(display.innerText) : 1;
                if (display) display.innerText = "1";
            }

            agregarAlCarritoDirecto(id, nombre, precio, imagenes, cantidad);
        }
    });


});



const traductorColores = {
    negro: "#000000",
    blanco: "#ffffff",
    rojo: "#ff4d4d",
    azul: "#007bff",
    gris: "#888888",
    plomo: "#a6a6a6",
    plateado: "#e0e0e0",
    dorado: "#ffd700",
    verde: "#28a745",
    amarillo: "#ffc107",
    naranja: "#fd7e14",
    morado: "#6f42c1",
    violeta: "#8a2be2",
    rosado: "#ff69b4",
    rosa: "#ff69b4",
    marron: "#8b4513",
    cafe: "#8b4513",
    café: "#8b4513"
};


function obtenerColorCSS(nombre) {

    if (!nombre) {
        return "#cccccc";
    }

    const limpio = nombre
        .toString()
        .trim()
        .toLowerCase();

    return traductorColores[limpio] || limpio;
}

function seleccionarColorProducto(productoId, varianteIndex) {

    const producto = window.productosAgrupados?.find(
        p => p.id === productoId
    );

    if (!producto) {
        console.error("Producto no encontrado:", productoId);
        return;
    }

    const variantes =
        producto.variantes ||
        producto.Variantes ||
        [];

    const variante = variantes[varianteIndex];


    if (!variante) {
        console.error(
            "Variante no encontrada:",
            varianteIndex
        );
        return;
    }

    // ==================================================
    // VISIBILIDAD DE PRECIOS
    // ==================================================

    const mostrarPrecioProducto = estaLogueado || (
        mostrarPreciosGeneral &&
        (
            variante.mostrarPrecio ??
            variante.MostrarPrecio ??
            true
        )
    );

    actualizarUrlProducto(producto, variante);

    const card = document.getElementById(
        `producto-${productoId}`
    );

    if (!card) return;


    // ==================================================
    // GUARDAR VARIANTE SELECCIONADA
    // ==================================================

    card.dataset.varianteIndex = varianteIndex;


    // ==================================================
    // IMAGEN PRINCIPAL
    // ==================================================

    const imagenPrincipal =
        card.querySelector(".main-product-image");

    if (imagenPrincipal) {

        imagenPrincipal.src =
            variante.url_Equipo || "";

    }


    // ==================================================
    // MINIATURAS
    // ==================================================

    const thumbnailContainer =
        card.querySelector(".thumbnail-container");

    if (thumbnailContainer) {

        const imagenes = [
            variante.url_Equipo,
            variante.url1,
            variante.url2,
            variante.url3
        ].filter(Boolean);

        thumbnailContainer.innerHTML =
            imagenes.map((url, index) => `
                <img
                    src="${url}"
                    class="thumbnail-image ${index === 0
                    ? "active-thumb"
                    : ""
                }"
                    onclick="seleccionarMiniaturaProducto(
                        this,
                        '${url}',
                        ${productoId}
                    )"
                />
            `).join("");
    }


    // ==================================================
    // ACTUALIZAR INDICADORES AL CAMBIAR DE COLOR
    // ==================================================

    card.dataset.imagenIndex = 0;

    const indicadores = card.querySelector(".indicadores-imagenes");

    if (indicadores) {

        const imagenes = [
            variante.url_Equipo,
            variante.url1,
            variante.url2,
            variante.url3
        ].filter(Boolean);

        indicadores.innerHTML = imagenes
            .map((url, index) => `
            <button
                type="button"
                class="indicador-imagen ${index === 0 ? "activo" : ""}"
                aria-label="Mostrar imagen ${index + 1}"
                onclick="seleccionarImagenIndicador(${productoId}, ${index})"
            ></button>
        `)
            .join("");
    }

    // ==================================================
    // COLOR SELECCIONADO
    // ==================================================

    // ==================================================
    // MOSTRAR SOLO EL NOMBRE DEL COLOR SELECCIONADO
    // ==================================================

    card.querySelectorAll(".color-opcion-producto").forEach(
        (opcion, index) => {

            const nombre = opcion.querySelector(
                ".color-nombre-opcion"
            );

            if (nombre) {
                nombre.style.visibility =
                    index === varianteIndex ? "visible" : "hidden";
            }
        }
    );

    // ==================================================
    // DESCRIPCIÓN CORTA
    // ==================================================

    const descripcion =
        card.querySelector(".producto-descripcion");

    if (descripcion) {
        descripcion.innerText =
            variante.descripcion || "";
    }


    // ==================================================
    // ESTADO DE LA VARIANTE
    // ==================================================

    const indicadorEstado = card.querySelector(
        ".producto-estado"
    );

    if (indicadorEstado) {

        const estado = String(
            variante.estado ?? variante.Estado ?? ""
        ).trim().toLowerCase();

        if (estado === "inactivo") {

            indicadorEstado.innerText = "INACTIVO";
            indicadorEstado.style.display = "inline-block";

        } else if (estado === "agotado") {

            indicadorEstado.innerText = "AGOTADO";
            indicadorEstado.style.display = "inline-block";

        } else {

            indicadorEstado.innerText = "";
            indicadorEstado.style.display = "none";
        }
    }

    // ==================================================
    // DESCRIPCIÓN DETALLADA
    // ==================================================

    const descripcionDetallada =
        card.querySelector(".producto-descripcion-detallada");

    if (descripcionDetallada) {
        descripcionDetallada.innerText =
            variante.descripcion1 || "";
    }


    // ==================================================
    // GARANTÍA
    // ==================================================

    const garantia =
        card.querySelector(".producto-garantia");

    if (garantia) {
        garantia.innerText =
            variante.garantia || "";
    }


    // ==================================================
    // PRECIO ACTUAL
    // ==================================================

   // ==================================================
// PRECIO ACTUAL
// ==================================================

const precio = card.querySelector(".producto-precio");

if (precio) {

    if (mostrarPrecioProducto) {

        precio.innerText =
            `S/. ${parseFloat(
                variante.precio || 0
            ).toFixed(2)}`;

    } else {

        precio.innerText = "";

    }
}
    // ==================================================
    // MOSTRAR / OCULTAR BLOQUE DE PRECIOS
    // ==================================================

    const bloquePrecios = card.querySelector(
        ".producto-precios-bloque"
    );

    if (bloquePrecios) {
        bloquePrecios.style.display =
            mostrarPrecioProducto ? "block" : "none";
    }


    // ==================================================
    // DESCUENTO
    // ==================================================

    const descuento =
        card.querySelector(".producto-descuento");

    if (descuento) {

        const descuentoValor =
            parseFloat(
                variante.descuento || 0
            );

        if (descuentoValor > 0) {

            descuento.innerText =
                `-${descuentoValor}%`;

            descuento.style.display =
                "inline-flex";

        } else {

            descuento.innerText = "";

            descuento.style.display =
                "none";
        }
    }


    // ==================================================
    // PRECIO ANTES
    // ==================================================

    const precioAntes =
        card.querySelector(
            ".producto-precio-antes"
        );

    if (precioAntes) {

        const precioAntesValor =
            parseFloat(
                variante.precio_Antes || 0
            );

        const descuentoValor =
            parseFloat(
                variante.descuento || 0
            );

        if (
            precioAntesValor > 0 &&
            descuentoValor > 0
        ) {

            precioAntes.innerText =
                `S/. ${precioAntesValor.toFixed(2)}`;

            precioAntes.style.display =
                "inline";

        } else {

            precioAntes.innerText = "";

            precioAntes.style.display =
                "none";
        }
    }


    // ==================================================
    // CÓDIGO
    // ==================================================

    const codigo =
        card.querySelector(
            ".producto-codigo"
        );

    if (codigo) {

        codigo.innerText =
            variante.codigo_Producto ||
            "N/A";

    }


    // ==================================================
    // MARCAR COLOR ACTIVO
    // ==================================================


    // MARCAR COLOR ACTIVO

    card.querySelectorAll(".color-selector").forEach(btn => {

        const indice = parseInt(btn.dataset.variante);

        if (indice === varianteIndex) {

            btn.classList.add("color-activo");

            // Borde fucsia fino
            btn.style.border = "1px solid #d7007c";
            btn.style.boxShadow = "none";

        } else {

            btn.classList.remove("color-activo");

            // Borde gris fino para los demás colores
            btn.style.border = "1px solid #ccc";
            btn.style.boxShadow = "none";
        }

    });

    // ==================================================
    // ACTUALIZAR BOTÓN CARRITO
    // ==================================================

    const botonCarrito =
        card.querySelector(
            ".btn-agregar-carrito"
        );

    if (botonCarrito) {

        const imagenes = [
            variante.url_Equipo,
            variante.url1,
            variante.url2,
            variante.url3
        ].filter(Boolean);


        botonCarrito.setAttribute(
            "data-id",
            variante.id
        );


        botonCarrito.setAttribute(
            "data-nombre",
            `${producto.marca || "SIN MARCA"} ${producto.modelo || ""} - ${variante.color || ""}`
        );


        botonCarrito.setAttribute(
            "data-precio",
            variante.precio
        );


        botonCarrito.setAttribute(
            "data-imagenes",
            JSON.stringify(imagenes)
        );
    }
}

function seleccionarMiniaturaProducto(
    elemento,
    url,
    productoId
) {
    const card = document.getElementById(
        `producto-${productoId}`
    );

    if (!card) return;

    // ==========================================
    // GUARDAR ÍNDICE DE LA IMAGEN SELECCIONADA
    // ==========================================

    const miniaturas = Array.from(
        card.querySelectorAll(".thumbnail-image")
    );

    const indiceImagen = miniaturas.indexOf(elemento);

    card.dataset.imagenIndex = indiceImagen >= 0
        ? indiceImagen
        : 0;


    // ==========================================
    // CAMBIAR IMAGEN PRINCIPAL
    // ==========================================

    const imagenPrincipal =
        card.querySelector(".main-product-image");

    if (imagenPrincipal) {
        imagenPrincipal.src = url;
    }


    // ==========================================
    // MARCAR MINIATURA ACTIVA
    // ==========================================

    card.querySelectorAll(
        ".thumbnail-image"
    ).forEach(img => {
        img.classList.remove("active-thumb");
    });

    elemento.classList.add("active-thumb");
}


// =====================================================
// ACTUALIZAR IMAGEN E INDICADORES EN MÓVILES
// =====================================================

function actualizarImagenMovil(productoId, indice) {

    const card = document.getElementById(`producto-${productoId}`);
    if (!card) return;

    const producto = window.productosAgrupados?.find(
        p => Number(p.id) === Number(productoId)
    );

    if (!producto) return;

    const variantes = producto.variantes || producto.Variantes || [];

    const variante = variantes[Number(card.dataset.varianteIndex)];

    if (!variante) return;

    const imagenes = [
        variante.url_Equipo,
        variante.url1,
        variante.url2,
        variante.url3
    ].filter(Boolean);

    if (indice < 0 || indice >= imagenes.length) return;

    card.dataset.imagenIndex = indice;

    const imagen = card.querySelector(".main-product-image");

    if (imagen) {
        imagen.src = imagenes[indice];
    }

    card.querySelectorAll(".indicador-imagen").forEach((boton, i) => {
        boton.classList.toggle("activo", i === indice);
    });
}


// =====================================================
// SELECCIONAR IMAGEN TOCANDO UNA RAYITA
// =====================================================

function seleccionarImagenIndicador(productoId, indice) {

    actualizarImagenMovil(productoId, indice);
}

// =====================================================
// DESLIZAMIENTO TÁCTIL EXCLUSIVO PARA MÓVILES
// =====================================================


function inicializarDeslizamientoMovil(contenedor) {

    if (!window.matchMedia("(max-width: 576px)").matches) return;

    contenedor.querySelectorAll(".main-image-container").forEach(area => {

        if (area.dataset.swipeInicializado === "true") return;

        area.dataset.swipeInicializado = "true";

        let inicioX = 0;
        let inicioY = 0;
        let desplazamientoX = 0;
        let arrastrando = false;
        let movimientoHorizontal = false;
        let imagenOriginal = null;
        let imagenSiguiente = null;
        let anchoArea = 0;
        let indiceDestino = -1;
        let imagenesActuales = [];

        const card = area.closest(".product-gallery");

        if (!card) return;

        function limpiarDeslizamiento() {

            if (imagenSiguiente) {
                imagenSiguiente.remove();
                imagenSiguiente = null;
            }

            if (imagenOriginal) {
                imagenOriginal.style.transition = "";
                imagenOriginal.style.transform = "";
            }

            arrastrando = false;
            movimientoHorizontal = false;
            desplazamientoX = 0;
            indiceDestino = -1;
        }

        area.addEventListener("touchstart", e => {

            if (e.touches.length !== 1) return;

            imagenOriginal = area.querySelector(".main-product-image");

            if (!imagenOriginal) return;

            const productoId = Number(
                card.id.replace("producto-", "")
            );

            const producto = window.productosAgrupados?.find(
                p => Number(p.id) === productoId
            );

            if (!producto) return;

            const variantes = producto.variantes || producto.Variantes || [];

            const variante = variantes[Number(card.dataset.varianteIndex)];

            if (!variante) return;

            imagenesActuales = [
                variante.url_Equipo,
                variante.url1,
                variante.url2,
                variante.url3
            ].filter(Boolean);

            inicioX = e.touches[0].clientX;
            inicioY = e.touches[0].clientY;

            desplazamientoX = 0;
            arrastrando = true;
            movimientoHorizontal = false;

            anchoArea = area.offsetWidth;

            imagenOriginal.style.transition = "none";
            imagenOriginal.style.transform = "translateX(0)";

            area.dataset.suprimirClick = "false";

        }, { passive: true });

        area.addEventListener("touchmove", e => {

            if (!arrastrando || !imagenOriginal || e.touches.length !== 1) return;

            const actualX = e.touches[0].clientX;
            const actualY = e.touches[0].clientY;

            desplazamientoX = actualX - inicioX;

            const diferenciaY = actualY - inicioY;

            // Esperar a que el movimiento sea claramente horizontal
            if (!movimientoHorizontal) {

                if (
                    Math.abs(desplazamientoX) < 8 &&
                    Math.abs(diferenciaY) < 8
                ) return;

                // Si es un gesto vertical, permitir el scroll de la página
                if (Math.abs(diferenciaY) > Math.abs(desplazamientoX)) {
                    arrastrando = false;
                    imagenOriginal.style.transition = "";
                    return;
                }

                movimientoHorizontal = true;
            }

            e.preventDefault();

            const indiceActual = Number(card.dataset.imagenIndex || 0);

            const direccion = desplazamientoX < 0 ? 1 : -1;

            indiceDestino = indiceActual + direccion;

            if (
                indiceDestino < 0 ||
                indiceDestino >= imagenesActuales.length
            ) {
                indiceDestino = -1;

                if (imagenSiguiente) {
                    imagenSiguiente.remove();
                    imagenSiguiente = null;
                }

                imagenOriginal.style.transform =
                    `translateX(${desplazamientoX * 0.35}px)`;

                return;
            }

            // Crear la imagen siguiente una sola vez durante el gesto
            if (!imagenSiguiente) {

                imagenSiguiente = document.createElement("img");

                imagenSiguiente.src = imagenesActuales[indiceDestino];
                imagenSiguiente.className = "main-product-image swipe-preview-image";
                imagenSiguiente.onclick = imagenOriginal.onclick;

                imagenSiguiente.style.position = "absolute";
                imagenSiguiente.style.top = "0";
                imagenSiguiente.style.left = "0";
                imagenSiguiente.style.width = "100%";
                imagenSiguiente.style.height = "100%";
                imagenSiguiente.style.objectFit = "contain";
                imagenSiguiente.style.pointerEvents = "none";
                imagenSiguiente.style.transition = "none";
                imagenSiguiente.style.willChange = "transform";

                area.appendChild(imagenSiguiente);
            }

            // Si cambia la dirección durante el arrastre,
            // actualizar la imagen de vista previa
            if (imagenSiguiente.src !== imagenesActuales[indiceDestino]) {
                imagenSiguiente.src = imagenesActuales[indiceDestino];
            }

            if (desplazamientoX < 0) {

                imagenSiguiente.style.transform =
                    `translateX(${anchoArea + desplazamientoX}px)`;

            } else {

                imagenSiguiente.style.transform =
                    `translateX(${-anchoArea + desplazamientoX}px)`;
            }

            imagenOriginal.style.transform =
                `translateX(${desplazamientoX}px)`;

        }, { passive: false });

        area.addEventListener("touchend", () => {

            if (!arrastrando || !imagenOriginal) return;

            arrastrando = false;

            const deslizar = movimientoHorizontal &&
                Math.abs(desplazamientoX) >= 40 &&
                indiceDestino >= 0;

            if (movimientoHorizontal) {
                area.dataset.suprimirClick = "true";
            }

            if (!imagenSiguiente || !deslizar) {

                // Regresar suavemente a la imagen actual
                imagenOriginal.style.transition =
                    "transform 0.25s cubic-bezier(0.22, 0.61, 0.36, 1)";

                imagenOriginal.style.transform = "translateX(0)";

                if (imagenSiguiente) {

                    imagenSiguiente.style.transition =
                        "transform 0.25s cubic-bezier(0.22, 0.61, 0.36, 1)";

                    imagenSiguiente.style.transform =
                        desplazamientoX < 0
                            ? `translateX(${anchoArea}px)`
                            : `translateX(${-anchoArea}px)`;

                    imagenSiguiente.addEventListener("transitionend", function () {

                        // La imagen entrante ya está en el centro.
                        // Ocultamos momentáneamente la imagen original
                        // para evitar que se vea el cambio de src.
                        imagenOriginal.style.transition = "none";
                        imagenOriginal.style.opacity = "0";

                        // Actualizar la imagen principal y los indicadores
                        actualizarImagenMovil(
                            Number(card.id.replace("producto-", "")),
                            indiceDestino
                        );

                        // Restablecer posición de la imagen principal
                        imagenOriginal.style.transform = "translateX(0)";

                        // Retirar la imagen temporal
                        if (imagenSiguiente) {
                            imagenSiguiente.remove();
                            imagenSiguiente = null;
                        }

                        // Mostrar la imagen principal ya actualizada
                        imagenOriginal.style.opacity = "1";
                        imagenOriginal.style.transition = "";
                        imagenOriginal.style.transform = "";

                        arrastrando = false;
                        movimientoHorizontal = false;
                        desplazamientoX = 0;
                        indiceDestino = -1;

                    }, { once: true });
                }

                // Reinicio por seguridad si no se produce transitionend
                // en un movimiento prácticamente nulo
                if (Math.abs(desplazamientoX) < 2) {
                    limpiarDeslizamiento();
                }

                return;
            }

            // Deslizamiento completado: avanzar o retroceder
            // Deslizamiento completado: avanzar o retroceder
            const indiceFinal = indiceDestino;

            const duracionDeslizamiento = "0.25s";
            const curvaDeslizamiento = "cubic-bezier(0.22, 0.61, 0.36, 1)";

            imagenOriginal.style.transition =
                `transform ${duracionDeslizamiento} ${curvaDeslizamiento}`;

            imagenSiguiente.style.transition =
                `transform ${duracionDeslizamiento} ${curvaDeslizamiento}`;

            const direccionFinal = desplazamientoX < 0 ? -1 : 1;

            imagenOriginal.style.transform =
                `translateX(${direccionFinal * anchoArea}px)`;

            imagenSiguiente.style.transform = "translateX(0)";

            imagenSiguiente.addEventListener("transitionend", function (e) {

                if (e.propertyName !== "transform") return;

                // Actualizar el índice de la imagen actual
                card.dataset.imagenIndex = indiceFinal;

                // Actualizar los indicadores
                card.querySelectorAll(".indicador-imagen").forEach((boton, i) => {
                    boton.classList.toggle("activo", i === indiceFinal);
                });

                // La imagen entrante se convierte en la imagen principal.
                // No volvemos a cambiar su src, porque ya contiene la imagen correcta.
                imagenSiguiente.classList.remove("swipe-preview-image");

                // Limpiar estilos temporales de la imagen entrante
                imagenSiguiente.style.transition = "none";
                imagenSiguiente.style.transform = "none";
                imagenSiguiente.removeAttribute("style");

                // Retirar la imagen anterior
                imagenOriginal.remove();

                // La nueva imagen queda como imagen principal
                imagenOriginal = imagenSiguiente;
                imagenSiguiente = null;

                // Reiniciar estado del gesto
                arrastrando = false;
                movimientoHorizontal = false;
                desplazamientoX = 0;
                indiceDestino = -1;

            }, { once: true });

        }, { passive: true });

        area.addEventListener("touchcancel", () => {

            if (!arrastrando) return;

            arrastrando = false;

            if (imagenOriginal) {
                imagenOriginal.style.transition =
                    "transform 0.25s ease";
                imagenOriginal.style.transform = "translateX(0)";
            }

            if (imagenSiguiente) {
                imagenSiguiente.style.transition =
                    "transform 0.25s ease";

                imagenSiguiente.style.transform =
                    desplazamientoX < 0
                        ? `translateX(${anchoArea}px)`
                        : `translateX(${-anchoArea}px)`;

                imagenSiguiente.addEventListener("transitionend", () => {
                    limpiarDeslizamiento();
                }, { once: true });
            } else {
                limpiarDeslizamiento();
            }

        }, { passive: true });

        // Evitar abrir el zoom al soltar el dedo después de deslizar
        area.addEventListener("click", e => {

            if (area.dataset.suprimirClick === "true") {

                e.preventDefault();
                e.stopPropagation();

                area.dataset.suprimirClick = "false";
            }

        }, true);

    });
}



function abrirZoomProductoSeleccionado(productoId) {

    history.replaceState(
        null,
        "",
        `/Producto/Detalle/${productoId}`
    );

    const producto =
        window.productosAgrupados?.find(
            p => p.id === productoId
        );

    if (!producto) {
        console.error(
            "Producto no encontrado:",
            productoId
        );
        return;
    }

    const card =
        document.getElementById(
            `producto-${productoId}`
        );

    if (!card) {
        console.error(
            "No se encontró la tarjeta:",
            productoId
        );
        return;
    }


    // ==========================================
    // VARIANTE SELECCIONADA
    // ==========================================

    const varianteIndex =
        parseInt(
            card.dataset.varianteIndex || "0"
        );

    const variantes =
        producto.variantes ||
        producto.Variantes ||
        [];

    const variante =
        variantes[varianteIndex];

    if (!variante) {
        console.error(
            "Variante no encontrada:",
            varianteIndex
        );
        return;
    }


    // ==========================================
    // IMÁGENES DE LA VARIANTE
    // ==========================================

    const imagenes = [
        variante.url_Equipo,
        variante.url1,
        variante.url2,
        variante.url3
    ].filter(Boolean);


    // ==========================================
    // OBTENER LA IMAGEN QUE SE VE ACTUALMENTE
    // ==========================================

    const imagenPrincipal =
        card.querySelector(
            ".main-product-image"
        );

    let imagenSeleccionada = null;

    if (imagenPrincipal) {
        imagenSeleccionada =
            imagenPrincipal.src;
    }


    // ==========================================
    // BUSCAR QUÉ POSICIÓN TIENE ESA IMAGEN
    // ==========================================

    let indiceImagen = imagenes.findIndex(
        url => url === imagenSeleccionada
    );


    // ==========================================
    // SI NO SE ENCUENTRA, USAMOS DATASET
    // ==========================================

    if (indiceImagen === -1) {

        indiceImagen =
            parseInt(
                card.dataset.imagenIndex || "0"
            );

    }


    // ==========================================
    // SEGURIDAD
    // ==========================================

    if (
        indiceImagen < 0 ||
        indiceImagen >= imagenes.length
    ) {
        indiceImagen = 0;
    }


    // ==========================================
    // CREAR OBJETO PARA EL ZOOM
    // ==========================================

    const itemZoom = {

        ...producto,

        id: variante.id,

        color:
            variante.color,

        precio:
            variante.precio,

        precio_Antes:
            variante.precio_Antes,

        descuento:
            variante.descuento,

        estado:
            variante.estado,

        descripcion:
            variante.descripcion,

        descripcion1:
            variante.descripcion1,

        garantia:
            variante.garantia,

        url_Equipo:
            variante.url_Equipo,

        url1:
            variante.url1,

        url2:
            variante.url2,

        url3:
            variante.url3,

        codigo_Producto:
            variante.codigo_Producto ||
            producto.codigo_Producto,

        variantes:
            variantes,

        varianteSeleccionadaIndex:
            varianteIndex,

        // ======================================
        // ESTA ES LA IMAGEN QUE DEBE ABRIRSE
        // ======================================

        indiceImagenSeleccionada:
            indiceImagen,

        imagenSeleccionada:
            imagenes[indiceImagen]
    };

    // Generar URL amigable sin salir de la página
    const slug = generarSlugProducto(producto, variante);

    const nuevaUrl =
        `/Producto/Detalle/${producto.id}/${slug}`;

    window.history.pushState({}, "", nuevaUrl);

    abrirZoom(itemZoom);
}




async function cargarProductos() {
    const contenedor = document.getElementById("contenedorProductos");
    if (!contenedor) return;

    try {
        const response = await fetch("/Catalogo/Listar");
        if (!response.ok) throw new Error(`Error al listar equipos: ${response.status}`);

        const data = await response.json();
        await cargarConfiguracionPrecios();
        data.forEach(producto => {
            const variantes = producto.variantes || producto.Variantes || [];
            variantes.forEach(adaptarImagenesParaVista);
            if (variantes.length) {
                producto.url_Equipo = variantes[0].url_Equipo;
                producto.url1 = variantes[0].url1;
                producto.url2 = variantes[0].url2;
                producto.url3 = variantes[0].url3;
            }
        });
        window.productosAgrupados = data;

        sincronizarCarritoConCatalogo(data);

        contenedor.innerHTML = "";


        let productosTipoEquipo;

        // Cuando hay una búsqueda, buscar en todo el catálogo.
        // Cuando no hay búsqueda, conservar los filtros de navegación.
        if (terminoBusquedaProductos) {
            productosTipoEquipo = filtrarProductosPorBusqueda(
                data,
                terminoBusquedaProductos
            );
        } else {
            // 1. Categoría
            const productosCategoria = obtenerProductosPorCategoria(data);

            // 2. Subcategoría
            const productosSubcategoria = subcategoriaSeleccionada
                ? productosCategoria.filter(item =>
                    Number(item.idSubcategoria ?? item.IdSubcategoria) ===
                    Number(subcategoriaSeleccionada)
                )
                : productosCategoria;

            // 3. Tipo de equipo
            productosTipoEquipo = tipoEquipoSeleccionado
                ? productosSubcategoria.filter(item => {
                    const tipo =
                        item.tipo_Equipo ??
                        item.tipoEquipo ??
                        item.Tipo_Equipo ??
                        item.tipo_equipo;

                    return String(tipo || "").trim().toLowerCase() ===
                        String(tipoEquipoSeleccionado).trim().toLowerCase();
                })
                : productosSubcategoria;
        }

        // 4. Mantener los filtros existentes de marca y precio
        const productosFiltrados =
            obtenerProductosFiltrados(productosTipoEquipo);


        productosFiltrados.forEach(item => {


            // =====================================================
            // OBTENER VARIANTES
            // =====================================================

            const variantes =
                item.variantes ||
                item.Variantes ||
                [];

            if (variantes.length === 0) {
                console.warn(
                    "Producto sin variantes:",
                    item.id
                );
                return;
            }

            // Primera variante seleccionada por defecto
            // =====================================================
            // FILTRAR VARIANTES SEGÚN SU ESTADO
            // =====================================================

            const variantesVisibles = variantes
                .map((variante, index) => ({ variante, index }))
                .filter(({ variante }) => {

                    const estado = String(
                        variante.estado ?? variante.Estado ?? ""
                    ).trim().toLowerCase();

                    // Administrador ve todas las variantes.
                    // Público solo ve las que no están inactivas.
                    return estaLogueado || estado !== "inactivo";
                });

            // Si todas están inactivas, ocultar el producto al público.
            if (variantesVisibles.length === 0) {
                return;
            }

            // Primera variante disponible
            const indiceInicial = variantesVisibles[0].index;
            const varianteInicial = variantesVisibles[0].variante;

            // =====================================================
            // VISIBILIDAD DE PRECIOS
            // =====================================================

            const mostrarPrecioProducto = estaLogueado || (
                mostrarPreciosGeneral &&
                (
                    varianteInicial.mostrarPrecio ??
                    varianteInicial.MostrarPrecio ??
                    true
                )
            );

            const estadoEquipo = String(
                varianteInicial.estado ?? varianteInicial.Estado ?? ""
            ).trim().toLowerCase();

            // =====================================================
            // COLORES ÚNICOS
            // =====================================================
            // =====================================================
            // COLORES / VARIANTES
            // =====================================================

            const coloresHTML = variantesVisibles
                .filter(({ variante }) => {
                    const colorNombre = (variante.color || "").trim().toLowerCase();

                    return colorNombre !== "" && colorNombre !== "sin color";
                })
                .map(({ variante, index }) => {

                    const colorNombre = variante.color.trim();
                    const colorCSS = obtenerColorCSS(colorNombre);
                    const seleccionado = index === 0;

                    return `
            <div
                class="color-opcion-producto"
                style="
                    display:inline-flex;
                    flex-direction:column;
                    align-items:center;
                    gap:4px;
                "
            >
                <button
                    type="button"
                    class="color-selector ${seleccionado ? "color-activo" : ""}"
                    data-variante="${index}"
                    aria-label="${colorNombre}"
                    onclick="seleccionarColorProducto(${item.id}, ${index})"
                    style="
                        width:20px;
                        height:20px;
                        border-radius:50%;
                        padding:0;
                        cursor:pointer;
                        background-color:${colorCSS};
                        border:1px solid ${seleccionado ? "#ff0094" : "#ccc"};
                        box-shadow:none;
                        transition:all .2s;
                    "
                ></button>

                <span
                    class="color-nombre-opcion"
                    style="
                        visibility:${seleccionado ? "visible" : "hidden"};
                        height:14px;
                        line-height:14px;
                        white-space:nowrap;
                        font-family:'Montserrat',sans-serif;
                        font-size:10px;
                        color:#555;
                        text-align:center;
                    "
                >${colorNombre}</span>
            </div>
        `;
                })
                .join("");
            

            // =====================================================
            // IMÁGENES DE LA VARIANTE INICIAL
            // =====================================================

            const imagenesIniciales = [
                varianteInicial.url_Equipo,
                varianteInicial.url1,
                varianteInicial.url2,
                varianteInicial.url3
            ].filter(Boolean);

            // =====================================================
            // GENERAR MINIATURAS
            // =====================================================

            const miniaturasHTML = imagenesIniciales
                .map((url, index) => `
                    <img
                        src="${url}"
                        class="thumbnail-image ${index === 0 ? "active-thumb" : ""}"
                        onclick="seleccionarMiniaturaProducto(
                            this,
                            '${url}',
                            ${item.id}
                        )"
                    />
                `)
                .join("");

            // =====================================================
            // INDICADORES DE IMÁGENES PARA MÓVILES
            // =====================================================

            const indicadoresHTML = imagenesIniciales
                .map((url, index) => `
        <button
            type="button"
            class="indicador-imagen ${index === 0 ? "activo" : ""}"
            aria-label="Mostrar imagen ${index + 1}"
            onclick="seleccionarImagenIndicador(${item.id}, ${index})"
        ></button>
    `)
                .join("");


            contenedor.innerHTML += `

                <div
    class="product-gallery"
    id="producto-${item.id}"
    data-variante-index="${indiceInicial}"
    onclick="if (!event.target.closest('button, input, label, .thumbnail-container, .indicadores-imagenes, .producto-colores-container, .control-precios, .product-actions, .main-image-container')) abrirZoomProductoSeleccionado(${item.id})"
>

                    <!-- TIPO -->
                    <div class="tipo-equipo-badge">
                        ${item.tipo_Equipo || ""}
                    </div>


                    <!-- IMAGEN PRINCIPAL -->
                    <div class="main-image-container">

                        <img
                            id="main-${item.id}"
                            src="${varianteInicial.url_Equipo || ""}"
                            class="main-product-image"
                            style="cursor:pointer"
                            data-url="/Producto/Detalle/${item.id}"
                            onclick="abrirZoomProductoSeleccionado(${item.id})"
                        />

                    </div>


                    <!-- MINIATURAS -->
                    <div class="thumbnail-container">

                        ${miniaturasHTML}

                    </div>

                    <!-- INDICADORES PARA MÓVILES -->
<div class="indicadores-imagenes">
    ${indicadoresHTML}
</div>

                    <!-- COLORES -->
<div
    class="producto-colores-container"
    style="
        display:flex;
        align-items:center;
        gap:8px;
        margin-top:10px;
        margin-bottom:8px;
        flex-wrap:wrap;
    "
>
    <span
        style="
            font-size:13px;
            color:#666;
            font-weight:600;
        "
    >
    </span>

    <div
        class="producto-colores"
        style="
            display:flex;
            align-items:center;
            gap:7px;
            flex-wrap:wrap;
        "
    >
        ${coloresHTML}
    </div>

    
</div>




<!-- INFORMACIÓN -->
<div
    class="product-info-block"
    style="
        text-align:left;
        margin-top:2px;
        line-height:1.5;
        display:flex;
        flex-direction:column;
        flex:1;
        min-width:0;
    "
>
    <div
        class="producto-info-contenido"
        style="
            background:#fbfbfb;
            padding:8px;
            border-radius:0px;
            border:1px dashed #e5e5e5;
            margin-bottom:8px;
            display:flex;
            flex-direction:column;
            flex:1;
            min-height:0;
            min-width:0;
        "
    >

        <!-- MARCA -->
        <strong
            class="producto-marca"
            style="
                display:block;
                margin:0;
                font-family:inherit;
                text-transform: uppercase;
                font-size:12px;
                font-weight:700;
                line-height:16px;
                color:#040404a8;
            "
        >
            ${item.marca || "SIN MARCA"}
        </strong>

        <span
    class="producto-estado"
    style="
        color:#ff4d4d;
        font-style:italic;
        font-weight:bold;
        margin-left:0;
        font-size:12px;
        display:${estadoEquipo === "inactivo" ||
                    estadoEquipo === "agotado"
                    ? "inline-block"
                    : "none"};
    "
>
    ${estadoEquipo === "inactivo"
                    ? "INACTIVO"
                    : estadoEquipo === "agotado"
                        ? "AGOTADO"
                        : ""}
</span>

        <!-- MODELO -->
        <span
            class="producto-modelo"
            style="
                display:-webkit-box;
                margin:8px 0 0;
                font-family:inherit;
                font-size:12px;
                font-weight:500;
                text-transform: uppercase;
                line-height:16px;
                color:#040404a8;
                -webkit-box-orient:vertical;
                -webkit-line-clamp:3;
                line-clamp:3;
                overflow:hidden;
                overflow-wrap:anywhere;
            "
        >
            ${item.modelo || ""}
        </span>

        <!-- DESCRIPCIÓN -->
        <span
            class="producto-descripcion"
            style="
                
                display:block;
                margin:2px 0 0;
                font-family:inherit;
                font-size:12px;
                font-weight:500;
                line-height:16px;
                text-transform: uppercase;
                color:#040404a8;
                -webkit-box-orient:vertical;
                -webkit-line-clamp:3;
                line-clamp:3;
                overflow:hidden;
                overflow-wrap:anywhere;
            "
        >
            ${varianteInicial.descripcion || ""}
        </span>

        <!-- AQUÍ CONTINÚA TU BLOQUE producto-pie-info -->

      <span style="display:block; height:2px; line-height:4px;"></span>

                            

<!-- ESPACIO FLEXIBLE: CÓDIGO Y PRECIOS -->
<div
    class="producto-pie-info"
    style="
        margin-top:auto;
        width:100%;
        flex-shrink:0;
    "
>
    <!-- CÓDIGO -->
    <small
        class="text-muted producto-codigo"
        style="
            display:block;
            margin-bottom:8px;
        "
    >
       C.P:  ${varianteInicial.codigo_Producto || "N/A"}
    </small>

 <!-- PRECIOS DEL PRODUCTO -->
<div
    class="producto-precios-bloque"
    style="display:${mostrarPrecioProducto ? "flex" : "none"} !important;"
>

    <!-- PRECIO ANTERIOR: SIEMPRE ARRIBA -->
    <span
        class="producto-precio-antes"
        style="
            display:${parseFloat(varianteInicial.precio_Antes || 0) > 0 &&
                    parseFloat(varianteInicial.descuento || 0) > 0
                    ? "block"
                    : "none"};
        "
    >
        ${parseFloat(varianteInicial.precio_Antes || 0) > 0 &&
                    parseFloat(varianteInicial.descuento || 0) > 0
                    ? "S/. " + parseFloat(varianteInicial.precio_Antes).toFixed(2)
                    : ""}
    </span>

    <!-- PRECIO ACTUAL Y DESCUENTO -->
    <div class="producto-precio-actual">
        <span class="producto-precio">
            S/. ${parseFloat(varianteInicial.precio || 0).toFixed(2)}
        </span>

       <span
    class="producto-descuento"
    style="
        background-color: #d7007c;
        color: #ffffff;
        font-size: .75em;
        font-weight: bold;
        padding: 2px 3px 2px 9px;
        line-height: 1.2;
        clip-path: polygon(
            25% 0,
            100% 0,
            100% 100%,
            25% 100%,
            0 50%
        );
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
        vertical-align: middle;
        display: ${parseFloat(varianteInicial.descuento || 0) > 0
                    ? "inline-block"
                    : "none"};
    "
>
    ${parseFloat(varianteInicial.descuento || 0) > 0
                    ? "-" + varianteInicial.descuento + "%"
                    : ""}
</span>





${!estaLogueado ? `

<button
    type="button"
    class="btn btn-primary btn-sm btn-agregar-carrito"
    data-id="${varianteInicial.id}"
    data-nombre="${item.marca || "SIN MARCA"} ${item.modelo || ""} - ${varianteInicial.color || ""}"
    data-precio="${varianteInicial.precio}"
    data-imagenes='${JSON.stringify(imagenesIniciales)}'
    aria-label="Agregar al carrito"
    title="Agregar al carrito"
    style="
        display:inline-flex;
        align-items:center;
        justify-content:center;
        width:36px;
        height:36px;
        padding:0;
        background:#000;
        color:#fff;
        border:1px solid #000;
        border-radius:5px;
        cursor:pointer;
    "
>
    <svg
        xmlns="http://www.w3.org/2000/svg"
        width="18"
        height="18"
        viewBox="0 0 18 14"
        fill="none"
        aria-hidden="true"
        style="display:block;width:18px;height:18px;color:#fff;flex-shrink:0;"
    >
        <path
            d="M2.41356 0H0.633226C0.283505 0 0 0.274055 0 0.612119C0 0.950182 0.283505 1.22424 0.633226 1.22424H1.96461L4.93162 9.41969C5.02053 9.66518 5.26053 9.82976 5.5296 9.82977H14.8765C15.1593 9.82976 15.408 9.64794 15.4856 9.38502L17.3896 2.93147C17.4855 2.6064 17.2905 2.26744 16.9543 2.1747C16.6179 2.08198 16.2673 2.27042 16.1714 2.59553L14.3985 8.60553H5.97855L3.01154 0.410072C2.92264 0.164559 2.68264 0 2.41356 0Z"
            fill="currentColor"
        />
        <circle cx="7.024" cy="11.994" r="1.45" fill="currentColor"/>
        <circle cx="13.08" cy="11.994" r="1.45" fill="currentColor"/>
        <path
            d="M10.29 0.65V6.62M7.21 3.64H13.37"
            stroke="currentColor"
            stroke-width="1.3"
            stroke-linecap="round"
        />
    </svg>
</button>


` : ''
        }





    </div>

</div>

                    </div>





${estaLogueado && mostrarBotonesGestion ? `
    <div class="control-precios"
         style="justify-content:center; margin:5px 0;">

        <span>Mostrar precios</span>

        <label class="switch-precios">
            <input
                type="checkbox"
                class="switch-precio-producto"
                ${(
                        varianteInicial.mostrarPrecio ??
                        varianteInicial.MostrarPrecio ??
                        true
                    ) ? "checked" : ""}
                onchange="alternarVisibilidadPrecioProducto(
                    ${item.id},
                    this
                )">

            <span class="slider-precios"></span>
        </label>

    </div>
` : ''}





                    <!-- ACCIONES -->
                    <div class="product-actions">

                        ${estaLogueado && mostrarBotonesGestion
                    ? `
                                <button
                                    class="btn btn-warning btn-sm w-100"
                                    onclick="editarEquipo(${item.id})"
                                >
                                    Editar
                                </button>

 

                                <button
    type="button"
    class="btn btn-danger btn-sm w-100"
    onclick="eliminarProductoCompleto(${item.id})"
>
    Eliminar producto
</button>



                            `
                    : `
                                


                            `
                }

                    </div>

                </div>
            `;
        });

        inicializarDeslizamientoMovil(contenedor);

    } catch (error) {

        console.error(
            "Error cargando productos:",
            error
        );

    }
}


async function guardarEquipo() {
    const idSubcategoria = document.getElementById("subcategoria").value;
    if (!idSubcategoria) { alert("Selecciona una subcategoría."); return; }
    if (imagenesAgregar.length === 0) { alert("Selecciona al menos una imagen"); return; }

    try {
        const imagenes = [];
        for (let i = 0; i < imagenesAgregar.length; i++) {
            const img = imagenesAgregar[i];
            let secureUrl = img;
            let publicId = "";
            if (!img.startsWith("http")) {
                const blob = await fetch(img).then(r => r.blob());
                const formData = new FormData();
                formData.append("file", blob);
                formData.append("upload_preset", "inventario_preset");
                const cloudResponse = await fetch("https://api.cloudinary.com/v1_1/dkxto4ymq/image/upload", { method: "POST", body: formData });
                if (!cloudResponse.ok) throw new Error("No se pudo subir una imagen a Cloudinary.");
                const cloudData = await cloudResponse.json();
                if (!cloudData.secure_url || !cloudData.public_id) throw new Error("Cloudinary no devolvió la URL o el PublicId.");
                secureUrl = cloudData.secure_url;
                publicId = cloudData.public_id;
            } else {
                throw new Error("No se pudo identificar el PublicId de una imagen existente. Vuelve a seleccionarla.");
            }
            imagenes.push({ urlImagen: secureUrl, publicId: publicId, ordenImagen: i + 1 });
        }

        const respuesta = await fetch("/Catalogo/Registrar", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                idSubcategoria: Number(idSubcategoria),
                tipo_Equipo: document.getElementById("tipoEquipo").value,
                color: document.getElementById("color").value,
                marca: document.getElementById("marca").value,
                modelo: document.getElementById("modelo").value,
                codigo_Producto: document.getElementById("codigoProducto").value,
                descripcion: document.getElementById("descripcion").value,
                descripcion1: document.getElementById("descripcion1").value,
                garantia: document.getElementById("garantia").value,
                precio: parseFloat(document.getElementById("precio").value) || 0,
                precio_Antes: document.getElementById("precioAntes").value !== "" ? parseFloat(document.getElementById("precioAntes").value) : null,
                descuento: document.getElementById("descuento").value !== "" ? parseFloat(document.getElementById("descuento").value) : 0,
                estado: document.getElementById("estado").value,
                imagenes: imagenes
            })
        });
        if (!respuesta.ok) throw new Error(`Error al guardar (${respuesta.status}): ${await respuesta.text()}`);

        mostrarToast("Equipo guardado correctamente");
        document.getElementById("fileImage").value = "";
        document.getElementById("formNuevoEquipo").reset();
        imagenesAgregar = [];
        document.getElementById("previewContainer").innerHTML = "";
        const subcategoriaSelect = document.getElementById("subcategoria");
        subcategoriaSelect.innerHTML = '<option value="">Seleccione una categoría primero</option>';
        subcategoriaSelect.disabled = true;
        $('#modalAgregar').modal('hide');
        cargarProductos();
    } catch (error) {
        console.error("Error al guardar el equipo:", error);
        alert("Error al guardar el equipo: " + error.message);
    }
}

let varianteEditandoId = null;
let variantesEquipoEditando = [];



async function editarEquipo(id) {
    try {
        imagenesEditar = [];

        const inputImagenes = document.getElementById("editar_fileImage");
        const preview = document.getElementById("editar_previewContainer");

        if (inputImagenes) inputImagenes.value = "";
        if (preview) preview.innerHTML = "";

        const response = await fetch(`/Catalogo/ObtenerVariantes?id=${encodeURIComponent(id)}`);
        if (!response.ok) throw new Error(`Error al obtener variantes: ${response.status}`);
        variantesEquipoEditando = await response.json();
        variantesEquipoEditando.forEach(adaptarImagenesParaVista);
        const item = variantesEquipoEditando[0];
        if (!item) { alert("Equipo no encontrado"); return; }

        if (variantesEquipoEditando.length === 0) {
            alert("Este equipo no tiene colores/variantes registrados.");
            return;
        }

        // Datos generales
        document.getElementById("editar_tipoEquipo").value =
            item.tipo_Equipo || "";

        document.getElementById("editar_marca").value =
            item.marca || "";

        document.getElementById("editar_modelo").value =
            item.modelo || "";

        // =========================================
        // CATEGORÍA Y SUBCATEGORÍA
        // =========================================

        // Asegurar que las categorías estén cargadas
        if (!categoriasEditar || categoriasEditar.length === 0) {
            await cargarCaracteristicasEditar();
        }

        const idSubcategoria =
            item.idSubcategoria ?? item.IdSubcategoria;

        const categoriaActual = categoriasEditar.find(categoria =>
            (categoria.subcategorias || []).some(sub =>
                Number(sub.idSubcategoria) === Number(idSubcategoria)
            )
        );

        const selectCategoria =
            document.getElementById("editar_categoria");

        const selectSubcategoria =
            document.getElementById("editar_subcategoria");

        if (categoriaActual) {
            selectCategoria.value =
                String(categoriaActual.idCategoria);

            cargarSubcategoriasEditar(
                categoriaActual.idCategoria,
                idSubcategoria
            );
        } else {
            selectCategoria.value = "";
            selectSubcategoria.innerHTML =
                '<option value="">No se encontró la subcategoría</option>';
            selectSubcategoria.disabled = true;

            console.warn(
                "No se encontró la categoría. idSubcategoria:",
                idSubcategoria
            );
        }

        // =========================================
        // SELECT DE COLORES
        // =========================================

        const selectColor =
            document.getElementById("editar_color");

        if (!selectColor) {
            console.error("No existe #editar_color");
            return;
        }

        selectColor.innerHTML =
            '<option value="">Seleccione un color...</option>';

        variantesEquipoEditando.forEach((variante, index) => {
            const option = document.createElement("option");
            option.value = index;
            option.textContent =
                variante.color || `Color ${index + 1}`;

            selectColor.appendChild(option);
        });

        // Cambiar color
        selectColor.onchange = function () {
            const indice = parseInt(this.value);

            if (
                isNaN(indice) ||
                !variantesEquipoEditando[indice]
            ) {
                limpiarDatosVarianteEditar();
                return;
            }

            cargarVarianteEnFormularioEditar(indice);
        };

        // Cargar primer color
        selectColor.value = "0";
        cargarVarianteEnFormularioEditar(0);

        // ============================================
        // BOTÓN ELIMINAR VARIANTE
        // ============================================

        let btnEliminarVariante = document.getElementById(
            "btnEliminarVariante"
        );

        if (!btnEliminarVariante) {
            btnEliminarVariante = document.createElement("button");
            btnEliminarVariante.id = "btnEliminarVariante";
            btnEliminarVariante.type = "button";
            btnEliminarVariante.className = "btn btn-danger btn-sm mt-2";
            btnEliminarVariante.textContent = "Eliminar esta variante";

            selectColor.insertAdjacentElement(
                "afterend",
                btnEliminarVariante
            );
        }

        btnEliminarVariante.onclick = function () {

            const indice = Number(selectColor.value);

            const varianteSeleccionada =
                variantesEquipoEditando[indice];

            if (!varianteSeleccionada) {
                alert("Selecciona una variante.");
                return;
            }

            const idVariante =
                varianteSeleccionada.id ??
                varianteSeleccionada.Id;

            eliminarVariante(idVariante);
        };

        // Botón actualizar
        const btnActualizar =
            document.getElementById("btnActualizar");

        if (btnActualizar) {
            btnActualizar.onclick = function () {
                actualizarEquipo(varianteEditandoId);
            };
        }

        // Mostrar modal
        $('#modalEditar').modal('show');

    } catch (error) {
        console.error("Error editarEquipo:", error);
        alert("Error al cargar equipo");
    }
}


function cargarVarianteEnFormularioEditar(indice) {

    const variante =
        variantesEquipoEditando[indice];

    if (!variante) {
        console.error(
            "Variante no encontrada:",
            indice
        );
        return;
    }


    // ============================================
    // GUARDAR ID REAL DE LA VARIANTE
    // ============================================

    varianteEditandoId = variante.id ?? variante.Id;

    // ============================================
    // COLOR
    // ============================================

    const selectColor =
        document.getElementById("editar_color");

    if (selectColor) {
        selectColor.value = indice;
    }

    // ============================================
    // CÓDIGO
    // ============================================

    const codigo =
        document.getElementById("editar_codigoProducto");

    if (codigo) {
        codigo.value =
            variante.codigo_Producto || "";
    }

    // ============================================
    // DESCRIPCIÓN CORTA
    // ============================================

    const descripcion =
        document.getElementById("editar_descripcion");

    if (descripcion) {
        descripcion.value =
            variante.descripcion || "";
    }

    // ============================================
    // DESCRIPCIÓN DETALLADA
    // ============================================

    const descripcion1 =
        document.getElementById("editar_descripcion1");

    if (descripcion1) {
        descripcion1.value =
            variante.descripcion1 || "";
    }

    // ============================================
    // GARANTÍA
    // ============================================

    const garantia =
        document.getElementById("editar_garantia");

    if (garantia) {
        garantia.value =
            variante.garantia || "";
    }

    // ============================================
    // PRECIO
    // ============================================

    const precio =
        document.getElementById("editar_precio");

    if (precio) {
        precio.value =
            variante.precio ?? "";
    }

    // ============================================
    // PRECIO ANTES
    // ============================================

    const precioAntes =
        document.getElementById("editar_precioAntes");

    if (precioAntes) {
        precioAntes.value =
            variante.precio_Antes ?? "";
    }

    // ============================================
    // DESCUENTO
    // ============================================

    const descuento =
        document.getElementById("editar_descuento");

    if (descuento) {
        descuento.value =
            variante.descuento ?? "";
    }

    // ============================================
    // ESTADO
    // ============================================

    const estado =
        document.getElementById("editar_estado");

    if (estado) {
        estado.value =
            variante.estado || "";
    }

    // ============================================
    // IMÁGENES DE ESTA VARIANTE
    // ============================================

    imagenesEditar = obtenerImagenesVariante(variante).map(imagen => ({
        idImagen: imagen.idImagen ?? imagen.IdImagen,
        urlImagen: imagen.urlImagen ?? imagen.UrlImagen,
        publicId: imagen.publicId ?? imagen.PublicId,
        ordenImagen: imagen.ordenImagen ?? imagen.OrdenImagen ?? 1
    }));

    renderPreview(
        "editar_previewContainer",
        imagenesEditar
    );

    // ============================================
    // RECALCULAR PRECIO
    // ============================================

    calcularPrecioEditar();

}

function calcularPrecioEditar() {

    const precioAntesInput =
        document.getElementById("editar_precioAntes");

    const descuentoInput =
        document.getElementById("editar_descuento");

    const precioInput =
        document.getElementById("editar_precio");

    if (
        !precioAntesInput ||
        !descuentoInput ||
        !precioInput
    ) {
        return;
    }

    const precioAntes =
        parseFloat(precioAntesInput.value) || 0;

    const descuento =
        parseFloat(descuentoInput.value) || 0;

    if (
        precioAntes > 0 &&
        descuento > 0
    ) {

        const precioCalculado =
            precioAntes -
            (
                precioAntes *
                descuento /
                100
            );

        precioInput.value =
            precioCalculado.toFixed(2);

    } else {

        precioInput.value =
            precioAntes > 0
                ? precioAntes.toFixed(2)
                : "";
    }
}

function limpiarDatosVarianteEditar() {

    varianteEditandoId = null;

    document.getElementById(
        "editar_codigoProducto"
    ).value = "";

    document.getElementById(
        "editar_descripcion"
    ).value = "";

    document.getElementById(
        "editar_descripcion1"
    ).value = "";

    document.getElementById(
        "editar_garantia"
    ).value = "";

    document.getElementById(
        "editar_precio"
    ).value = "";

    document.getElementById(
        "editar_precioAntes"
    ).value = "";

    document.getElementById(
        "editar_descuento"
    ).value = "";

    document.getElementById(
        "editar_estado"
    ).value = "";

    imagenesEditar = [];

    renderPreview(
        "editar_previewContainer",
        imagenesEditar
    );
}

async function actualizarEquipo(id) {
    const varianteActual = variantesEquipoEditando.find(v => Number(v.id ?? v.Id) === Number(id));
    if (!varianteActual) { alert("No se encontró la variante que se está editando."); return; }

    try {
        const imagenes = [];
        for (let i = 0; i < imagenesEditar.length; i++) {
            const imagen = imagenesEditar[i];
            if (typeof imagen === "object" && imagen.idImagen) {
                imagenes.push({
                    idImagen: imagen.idImagen,
                    urlImagen: imagen.urlImagen,
                    publicId: imagen.publicId,
                    ordenImagen: i + 1
                });
                continue;
            }
            const blob = await fetch(imagen).then(r => r.blob());
            const formData = new FormData();
            formData.append("file", blob);
            formData.append("upload_preset", "inventario_preset");
            const cloudResponse = await fetch("https://api.cloudinary.com/v1_1/dkxto4ymq/image/upload", { method: "POST", body: formData });
            if (!cloudResponse.ok) throw new Error("No se pudo subir una imagen nueva a Cloudinary.");
            const cloudData = await cloudResponse.json();
            if (!cloudData.secure_url || !cloudData.public_id) throw new Error("Cloudinary no devolvió la URL o el PublicId.");
            imagenes.push({ idImagen: 0, urlImagen: cloudData.secure_url, publicId: cloudData.public_id, ordenImagen: i + 1 });
        }

        const body = {
            tipo_Equipo: document.getElementById("editar_tipoEquipo").value,
            idSubcategoria: Number(document.getElementById("editar_subcategoria").value) || null,
            color: varianteActual.color || varianteActual.Color || "",
            marca: document.getElementById("editar_marca").value,
            modelo: document.getElementById("editar_modelo").value,
            codigo_Producto: document.getElementById("editar_codigoProducto").value,
            descripcion: document.getElementById("editar_descripcion").value,
            descripcion1: document.getElementById("editar_descripcion1").value,
            garantia: document.getElementById("editar_garantia").value,
            precio: parseFloat(document.getElementById("editar_precio").value) || 0,
            precio_Antes: document.getElementById("editar_precioAntes").value !== "" ? parseFloat(document.getElementById("editar_precioAntes").value) : null,
            descuento: document.getElementById("editar_descuento").value !== "" ? parseFloat(document.getElementById("editar_descuento").value) : 0,
            estado: document.getElementById("editar_estado").value,
            imagenes: imagenes
        };

        const response = await fetch(`/Catalogo/Editar?id=${encodeURIComponent(id)}`, {
            method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body)
        });
        const resultado = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(resultado.message || `Error al actualizar (${response.status})`);
        mostrarToast(resultado.advertencia || "Equipo actualizado correctamente");
        $('#modalEditar').modal('hide');
        cargarProductos();
    } catch (error) {
        console.error("Error actualizarEquipo:", error);
        alert("Error al actualizar el equipo: " + error.message);
    }
}


const modalAgregar = document.getElementById("modalAgregar");

if (modalAgregar) {
    modalAgregar.addEventListener("show.bs.modal", function () {
        const btn = modalAgregar.querySelector(".btn-primary");
        const preview = document.getElementById("previewContainer");

        if (btn && btn.innerText.trim() === "Guardar Equipo") {
            imagenesAgregar = [];

            if (preview) {
                preview.innerHTML = "";
            }
        }
    });
}


var imagenesActualesZoom = [];
var indiceActualZoom = 0;

function abrirZoom(item) {

    if (!item) return;

    // =====================================================
    // REINICIAR PRECIOS DEL ZOOM AL ABRIR CADA PRODUCTO
    // =====================================================

    const contenedorPreciosZoom =
        document.getElementById("zoom-precios-container");

    const badgeDescuentoZoom =
        document.getElementById("zoom-descuento-badge");

    const precioActualZoom =
        document.getElementById("zoom-precio-actual");

    const precioAntesZoom =
        document.getElementById("zoom-precio-antes-container");

    const textoPrecioAntesZoom =
        document.getElementById("zoom-precio-antes");

    if (contenedorPreciosZoom) {
        contenedorPreciosZoom.style.display = "none";
    }

    if (badgeDescuentoZoom) {
        badgeDescuentoZoom.style.display = "none";
        badgeDescuentoZoom.innerText = "";
    }

    if (precioActualZoom) {
        precioActualZoom.innerText = "";
    }

    if (precioAntesZoom) {
        precioAntesZoom.style.display = "none";
    }

    if (textoPrecioAntesZoom) {
        textoPrecioAntesZoom.innerText = "";
    }

    contraerMasCaracteristicas();
    // =====================================================
    // CANTIDAD
    // =====================================================

    cantidadActualZoom = 1;

    const displayZoom =
        document.getElementById("cant-display-zoom");

    if (displayZoom) {
        displayZoom.innerText = cantidadActualZoom;
    }


    // =====================================================
    // INFORMACIÓN DEL PRODUCTO
    // =====================================================

    const titulo =
        document.getElementById("zoom-titulo-producto");

    if (titulo) {
        titulo.innerText =
            `${item.marca || ""} ${item.modelo || ""}`;
    }

    const tipoBadge =
        document.getElementById("zoom-tipo-badge");

    if (tipoBadge) {
        tipoBadge.innerText =
            item.tipo_Equipo || "Producto";
    }

    const marca =
        document.getElementById("zoom-marca");

    if (marca) {
        marca.innerText =
            item.marca || "SIN MARCA";
    }

    const modeloDesc =
        document.getElementById("zoom-modelo-desc");

    if (modeloDesc) {
        modeloDesc.innerText =
            `${item.modelo || ""}${item.descripcion
                ? " - " + item.descripcion
                : ""
            }`;
    }

    const codigo =
        document.getElementById("zoom-codigo");

    if (codigo) {
        codigo.innerText =
            item.codigo_Producto || "N/A";
    }


    // =====================================================
    // GARANTÍA
    // =====================================================

    const contenedorGarantia =
        document.getElementById(
            "zoom-garantia-container"
        );

    const spanGarantia =
        document.getElementById(
            "zoom-garantia"
        );

    if (
        item.garantia &&
        item.garantia.toString().trim() !== ""
    ) {

        if (spanGarantia) {
            spanGarantia.innerText =
                item.garantia;
        }

        if (contenedorGarantia) {
            contenedorGarantia.style.display =
                "flex";
        }

    } else {

        if (contenedorGarantia) {
            contenedorGarantia.style.display =
                "none";
        }
    }


    // =====================================================
    // CARACTERÍSTICAS
    // =====================================================

    // =====================================================
    // TÍTULO Y CARACTERÍSTICAS
    // =====================================================

 
const tituloCaracteristicas = document.getElementById(
    "zoom-caracteristicas-titulo"
);

if (tituloCaracteristicas) {

    const partesTitulo = [
        item.tipo_Equipo,
        item.marca,
        item.modelo
    ].filter(valor => valor && valor.toString().trim() !== "");

    const descripcion = item.descripcion
        ? item.descripcion.toString().trim()
        : "";

    tituloCaracteristicas.innerText =
        partesTitulo.join(" ").toUpperCase() +
        (descripcion
            ? "\n" + descripcion.toUpperCase()
            : "");
}





    const txtCaracteristicas = document.getElementById(
        "zoom-caracteristicas-texto"
    );

    if (txtCaracteristicas) {
        txtCaracteristicas.innerText =
            item.descripcion1 ||
            "No hay características detalladas adicionales disponibles para este equipo.";
    }


    // =====================================================
    // PRECIOS
    // =====================================================
    // =====================================================
    // PRECIOS DEL ZOOM
    // =====================================================

    function actualizarPreciosZoom(productoZoom) {

        const contenedorPrecios =
            document.getElementById("zoom-precios-container");

        const precioActual =
            document.getElementById("zoom-precio-actual");

        const descuentoBadge =
            document.getElementById("zoom-descuento-badge");

        const precioAntesCont =
            document.getElementById("zoom-precio-antes-container");

        const precioAntesText =
            document.getElementById("zoom-precio-antes");

        // Determinar si existe un precio válido
        // =====================================================
        // REINICIAR ELEMENTOS DE PRECIO Y DESCUENTO
        // =====================================================

        if (descuentoBadge) {
            descuentoBadge.style.display = "none";
        }

        if (precioAntesCont) {
            precioAntesCont.style.display = "none";
        }

        // Determinar si existe un precio válido
        const precioValido =
            productoZoom.precio !== null &&
            productoZoom.precio !== undefined &&
            productoZoom.precio !== "" &&
            Number.isFinite(Number(productoZoom.precio)) &&
            Number(productoZoom.precio) > 0;

        // Si el precio está oculto, ocultar todo el bloque
        if (!precioValido) {

            if (contenedorPrecios) {
                contenedorPrecios.style.setProperty("display", "none", "important");
            }

            if (descuentoBadge) {
                descuentoBadge.style.display = "none";
                descuentoBadge.innerText = "";
            }

            if (precioActual) {
                precioActual.innerText = "";
            }

            if (precioAntesCont) {
                precioAntesCont.style.display = "none";
            }

            if (precioAntesText) {
                precioAntesText.innerText = "";
            }

            return;
        }

        // Mostrar el contenedor de precios
        if (contenedorPrecios) {
            contenedorPrecios.style.setProperty("display", "flex", "important");
        }

        // Precio actual
        if (precioActual) {
            precioActual.innerText =
                `S/. ${Number(productoZoom.precio).toFixed(2)}`;
        }

        // Descuento
        const descuento = Number(productoZoom.descuento || 0);

        if (precioValido && descuento > 0) {
            if (descuentoBadge) {
                descuentoBadge.innerText = `-${descuento}%`;
                descuentoBadge.style.display = "inline-flex";
            }

            if (
                precioAntesText &&
                precioAntesCont &&
                productoZoom.precio_Antes != null &&
                productoZoom.precio_Antes !== "" &&
                Number.isFinite(Number(productoZoom.precio_Antes))
            ) {
                precioAntesText.innerText =
                    `S/. ${Number(productoZoom.precio_Antes).toFixed(2)}`;

                precioAntesCont.style.display = "block";
            } else if (precioAntesCont) {
                precioAntesCont.style.display = "none";
            }
        } else {
            if (descuentoBadge) descuentoBadge.style.display = "none";
            if (precioAntesCont) precioAntesCont.style.display = "none";
        }
    }

    // Actualizar precios del producto inicial
    actualizarPreciosZoom(item);


    // =====================================================
    // OBTENER IMÁGENES
    // =====================================================
 

    imagenesActualesZoom = [
        item.url_Equipo,
        item.url1,
        item.url2,
        item.url3
    ].filter(Boolean);


    if (imagenesActualesZoom.length === 0) {
        console.warn(
            "El producto no tiene imágenes."
        );
        return;
    }


    // =====================================================
    // ⭐ DETERMINAR LA IMAGEN QUE SELECCIONÓ EL USUARIO
    // =====================================================

    let indiceInicial = 0;


    // Primero intentamos usar la URL exacta
    if (
        item.imagenSeleccionada &&
        imagenesActualesZoom.includes(
            item.imagenSeleccionada
        )
    ) {

        indiceInicial =
            imagenesActualesZoom.indexOf(
                item.imagenSeleccionada
            );

    }

    // Si no existe URL, usamos el índice
    else if (
        item.indiceImagenSeleccionada !== undefined &&
        item.indiceImagenSeleccionada !== null
    ) {

        indiceInicial =
            parseInt(
                item.indiceImagenSeleccionada
            ) || 0;
    }


    // =====================================================
    // SEGURIDAD
    // =====================================================

    if (
        indiceInicial < 0 ||
        indiceInicial >= imagenesActualesZoom.length
    ) {
        indiceInicial = 0;
    }


    // =====================================================
    // ⭐ GUARDAR ÍNDICE CORRECTO
    // =====================================================

    indiceActualZoom = indiceInicial;





    // =====================================================
    // MOSTRAR IMAGEN PRINCIPAL DEL MODAL
    // =====================================================

    const imgPrincipal =
        document.getElementById(
            "zoom-imagen-principal"
        );

    if (imgPrincipal) {

        imgPrincipal.src =
            imagenesActualesZoom[
            indiceActualZoom
            ];

        imgPrincipal.style.cursor = "zoom-in";

        imgPrincipal.onclick = function () {

            abrirImagenGrandeZoom(
                imagenesActualesZoom[indiceActualZoom],
                imagenesActualesZoom,
                indiceActualZoom
            );

        };
    }


    // =====================================================
    // FLECHAS
    // =====================================================

    const prevBtn =
        document.getElementById(
            "zoom-prev-btn"
        );

    const nextBtn =
        document.getElementById(
            "zoom-next-btn"
        );

    if (prevBtn && nextBtn) {

        const mostrarFlechas =
            imagenesActualesZoom.length > 1
                ? "flex"
                : "none";

        prevBtn.style.display =
            mostrarFlechas;

        nextBtn.style.display =
            mostrarFlechas;
    }


    // =====================================================
    // MINIATURAS DEL ZOOM
    // =====================================================

    const contenedorMiniaturas =
        document.getElementById(
            "zoom-galeria-miniaturas"
        );

    if (contenedorMiniaturas) {

        contenedorMiniaturas.innerHTML = "";

        imagenesActualesZoom.forEach(
            (url, index) => {

                const thumb =
                    document.createElement("img");

                thumb.src = url;

                thumb.id =
                    `zoom-thumb-${index}`;

                thumb.style.cssText = `
                    width:45px;
                    height:45px;
                    object-fit:cover;
                    border-radius:4px;
                    border:1px solid #ddd;
                    cursor:pointer;
                    transition:all .2s;
                `;


                // ⭐ MARCAR LA IMAGEN CORRECTA
                if (
                    index === indiceActualZoom
                ) {

                    thumb.style.borderColor =
                        "#ff0094";

                    thumb.style.boxShadow =
                        "0 0 4px rgba(0,123,255,.5)";
                }


                thumb.onclick =
                    function () {

                        seleccionarImagenZoom(
                            index
                        );
                    };


                contenedorMiniaturas.appendChild(
                    thumb
                );
            }
        );
    }


    // =====================================================
    // BOTÓN AGREGAR AL CARRITO
    // =====================================================

    const btnAgregar =
        document.getElementById(
            "zoom-btn-agregar"
        );

    if (btnAgregar) {

        btnAgregar.setAttribute(
            "data-id",
            item.id
        );

        btnAgregar.setAttribute(
            "data-nombre",
            `${item.marca || "SIN MARCA"} ${item.modelo || ""} - ${item.color || ""}`
        );

        btnAgregar.setAttribute(
            "data-precio",
            item.precio || 0
        );

        btnAgregar.setAttribute(
            "data-imagenes",
            JSON.stringify(
                imagenesActualesZoom
            )
        );
    }


    // =====================================================
    // COLORES / VARIANTES
    // =====================================================

    const contenedorColores =
        document.getElementById(
            "zoom-lista-colores"
        );

    const contenedorPadreColores =
        document.getElementById(
            "zoom-color-container"
        );


    if (
        contenedorColores &&
        contenedorPadreColores
    ) {

        contenedorColores.innerHTML = "";

        const variantes =
            item.variantes ||
            item.Variantes ||
            [];


        if (variantes.length > 0) {

            contenedorPadreColores.style.display =
                "block";


            variantes
                .filter(variante => {
                    const color = (variante.color || "")
                        .trim()
                        .toLowerCase();

                    return color !== "" && color !== "sin color";
                }).forEach(
                (variante, index) => {

                    const colorNombre =
                        variante.color ||
                        "Sin color";


                    const btnColor =
                        document.createElement(
                            "button"
                            );

                        btnColor.classList.add("color-circle");

                    btnColor.type =
                        "button";

                    btnColor.style.width =
                        "26px";

                    btnColor.style.height =
                        "26px";

                    btnColor.style.borderRadius =
                        "50%";

                    btnColor.style.padding =
                        "0";

                    btnColor.style.cursor =
                        "pointer";

                    btnColor.style.backgroundColor =
                        obtenerColorCSS(
                            colorNombre
                        );


                    // Evitar el mensaje emergente del navegador
                    btnColor.removeAttribute("title");

                    // Mostrar el nombre del color explícitamente
                    btnColor.setAttribute("aria-label", colorNombre);


                    const varianteActual =
                        item.varianteSeleccionadaIndex ??
                        0;


                    if (
                        index === varianteActual
                    ) {

                        btnColor.style.border =
                            "2px solid #fff";

                        btnColor.style.boxShadow =
                            "0 0 0 1px #ff0094";

                    } else {

                        btnColor.style.border =
                            "1px solid #ccc";

                        btnColor.style.boxShadow =
                            "none";
                    }


                    btnColor.onclick =
                        function () {

                            const nuevaVariante =
                                variantes[index];

                            if (!nuevaVariante)
                                return;

                            // Actualizar información de la variante seleccionada
                            item.varianteSeleccionadaIndex = index;
                            item.id = nuevaVariante.id;
                            item.color = nuevaVariante.color;

                            // Generar el slug de la nueva variante
                            const slug = generarSlugProducto(item, nuevaVariante);

                            // Actualizar la URL usando el ID de la nueva variante
                            const nuevaUrl =
                                `/Producto/Detalle/${nuevaVariante.id}/${slug}`;

                            window.history.replaceState({}, "", nuevaUrl);

                            // Actualizar información
                            item.varianteSeleccionadaIndex =
                                index;

                            item.id =
                                nuevaVariante.id;

                            item.color =
                                nuevaVariante.color;

                            item.precio =
                                nuevaVariante.precio;

                            item.precio_Antes =
                                nuevaVariante.precio_Antes;

                            item.descuento =
                                nuevaVariante.descuento;

                            item.estado =
                                nuevaVariante.estado;

                            item.descripcion =
                                nuevaVariante.descripcion;

                            item.descripcion1 =
                                nuevaVariante.descripcion1;


                            // ==========================================
                            // ACTUALIZAR CARACTERÍSTICAS DE LA VARIANTE
                            // ==========================================

                            const txtCaracteristicas = document.getElementById(
                                "zoom-caracteristicas-texto"
                            );

                            if (txtCaracteristicas) {
                                txtCaracteristicas.innerText =
                                    nuevaVariante.descripcion1 ||
                                    "No hay características detalladas adicionales disponibles para este equipo.";
                            }

                            item.garantia =
                                nuevaVariante.garantia;

                            item.codigo_Producto =
                                nuevaVariante.codigo_Producto;

                            item.url_Equipo =
                                nuevaVariante.url_Equipo;

                            item.url1 =
                                nuevaVariante.url1;

                            item.url2 =
                                nuevaVariante.url2;

                            item.url3 =
                                nuevaVariante.url3;


                            // Al cambiar de variante,
                            // empezamos por la primera imagen
                            imagenesActualesZoom = [
                                nuevaVariante.url_Equipo,
                                nuevaVariante.url1,
                                nuevaVariante.url2,
                                nuevaVariante.url3
                            ].filter(Boolean);

                            indiceActualZoom = 0;


                            // Imagen principal
                            if (imgPrincipal) {

                                imgPrincipal.src =
                                    imagenesActualesZoom[0];

                                imgPrincipal.style.cursor =
                                    "zoom-in";

                                imgPrincipal.onclick = function () {

                                    abrirImagenGrandeZoom(
                                        imagenesActualesZoom[
                                        indiceActualZoom
                                        ],
                                        imagenesActualesZoom,
                                        indiceActualZoom
                                    );

                                };
                            }


                            // Actualizar miniaturas
                            if (contenedorMiniaturas) {

                                contenedorMiniaturas.innerHTML =
                                    "";

                                imagenesActualesZoom.forEach(
                                    (url, imgIndex) => {

                                        const thumb =
                                            document.createElement(
                                                "img"
                                            );

                                        thumb.src =
                                            url;

                                        thumb.id =
                                            `zoom-thumb-${imgIndex}`;

                                        thumb.style.cssText = `
                                            width:45px;
                                            height:45px;
                                            object-fit:cover;
                                            border-radius:4px;
                                            border:1px solid #ddd;
                                            cursor:pointer;
                                        `;

                                        if (
                                            imgIndex === 0
                                        ) {

                                            thumb.style.borderColor =
                                                "#d7007c";

                                            thumb.style.boxShadow =
                                                "0 0 4px rgba(0,123,255,.5)";
                                        }

                                        thumb.onclick =
                                            function () {

                                                seleccionarImagenZoom(
                                                    imgIndex
                                                );
                                            };

                                        contenedorMiniaturas.appendChild(
                                            thumb
                                        );
                                    }
                                );
                            }


                            // Actualizar datos visuales
                            const zoomModeloDesc =
                                document.getElementById(
                                    "zoom-modelo-desc"
                                );

                            if (zoomModeloDesc) {

                                zoomModeloDesc.innerText =
                                    `${item.modelo || ""}${nuevaVariante.descripcion
                                        ? " - " +
                                        nuevaVariante.descripcion
                                        : ""
                                    }`;
                            }


                            const zoomCodigo =
                                document.getElementById(
                                    "zoom-codigo"
                                );

                            if (zoomCodigo) {

                                zoomCodigo.innerText =
                                    nuevaVariante.codigo_Producto ||
                                    "N/A";
                            }


                            // Actualizar precios según la variante seleccionada
                            actualizarPreciosZoom(nuevaVariante);


                            // Actualizar colores activos
                            // Actualizar colores activos
                            contenedorColores
                                .querySelectorAll("button")
                                .forEach(btn => {

                                    btn.style.border = "1px solid #ccc";
                                    btn.style.boxShadow = "none";
                                });

                            // Mantener fijos los círculos y reservar espacio para los nombres
                            contenedorColores
                                .querySelectorAll("span")
                                .forEach(span => {
                                    span.style.display = "block";
                                    span.style.visibility = "hidden";
                                });

                            // Mostrar el nombre del color seleccionado
                            textoColor.style.visibility = "visible";

                            // Resaltar el círculo seleccionado
                            this.style.border = "2px solid #fff";
                            this.style.boxShadow = "0 0 0 1px #d7007c";
                        };


                    // Contenedor del círculo y el nombre del color
                    const opcionColor = document.createElement("div");

                    opcionColor.style.display = "inline-flex";
                    opcionColor.style.flexDirection = "column";
                    opcionColor.style.alignItems = "center";
                    opcionColor.style.gap = "4px";

                    // Nombre visible del color
                    // Nombre del color: visible solo si está seleccionado
                    const textoColor = document.createElement("span");

                    textoColor.innerText = colorNombre;
                    textoColor.style.fontSize = "11px";
                    textoColor.style.color = "#555";
                    textoColor.style.fontFamily = "Montserrat, sans-serif";
                    textoColor.style.textAlign = "center";

                        textoColor.style.display = "block";
                        textoColor.style.visibility =
                            index === (item.varianteSeleccionadaIndex ?? 0)
                                ? "visible"
                                : "hidden";

                        textoColor.style.height = "14px";
                        textoColor.style.lineHeight = "14px";
                        textoColor.style.whiteSpace = "nowrap";
                        textoColor.style.margin = "0";

                    // Agregar círculo y texto
                    opcionColor.appendChild(btnColor);
                    opcionColor.appendChild(textoColor);

                    contenedorColores.appendChild(opcionColor);
                }
            );

        } else {

            contenedorPadreColores.style.display =
                "none";
        }
    }


    // =====================================================
    // MOSTRAR MODAL
    // =====================================================

    const modalZoom = $('#modalZoom');

    modalZoom.off('hidden.bs.modal.volverInicio');

    modalZoom.on('hidden.bs.modal.volverInicio', function () {
        window.history.replaceState(null, '', '/');
    });

    setTimeout(() => {
        modalZoom.modal('show');
    }, 100);
}

function generarSlugProducto(producto, variante) {
    const nombre = [
        producto.marca,
        producto.modelo,
        variante?.color
    ]
        .filter(Boolean)
        .join(" ");

    return nombre
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
}
function actualizarUrlProducto(producto, variante) {
    const slug = generarSlugProducto(producto, variante);

    const nuevaUrl =
        `/Producto/Detalle/${producto.id}/${slug}`;

    window.history.replaceState({}, "", nuevaUrl);
}
function seleccionarImagenZoom(index) {
    if (index < 0 || index >= imagenesActualesZoom.length) return;

    indiceActualZoom = index;
    const url = imagenesActualesZoom[indiceActualZoom];

    const imgPrincipal = document.getElementById("zoom-imagen-principal");
    if (imgPrincipal) imgPrincipal.src = url;

    const contenedorMiniaturas = document.getElementById("zoom-galeria-miniaturas");
    if (contenedorMiniaturas) {
        Array.from(contenedorMiniaturas.children).forEach(child => {
            child.style.borderColor = "#ddd";
            child.style.boxShadow = "none";
        });
    }

    const thumbActiva = document.getElementById(`zoom-thumb-${index}`);
    if (thumbActiva) {
        thumbActiva.style.borderColor = "#d7007c";
        thumbActiva.style.boxShadow = "0 0 4px rgba(0,123,255,0.5)";
        thumbActiva.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' }); 
    }
}

function navegarImagenZoom(direccion) {
    if (imagenesActualesZoom.length <= 1) return;

    let nuevoIndice = indiceActualZoom + direccion;


    if (nuevoIndice >= imagenesActualesZoom.length) {
        nuevoIndice = 0;
    } else if (nuevoIndice < 0) {
        nuevoIndice = imagenesActualesZoom.length - 1;
    }

    seleccionarImagenZoom(nuevoIndice);
}

function cambiarCantidadZoom(delta) {
    cantidadActualZoom += delta;
    if (cantidadActualZoom < 1) cantidadActualZoom = 1;
    const displayZoom = document.getElementById("cant-display-zoom");
    if (displayZoom) displayZoom.innerText = cantidadActualZoom;
}

function mostrarToast(mensaje, color = "#ECFDF3") {
    const toast = document.getElementById("toastMensaje");
    if (toast) {
        toast.innerHTML = `
            <span style="
                display: inline-flex;
                align-items: center;
                justify-content: center;
                width: 24px;
                height: 24px;
                border-radius: 50%;
                background: #07843B;
                color: #fff;
                font-weight: bold;
                font-size: 14px;
                margin-right: 10px;
                flex-shrink: 0;
            ">✓</span>
            <span style="color: #16803C;">${mensaje}</span>
        `;

        toast.style.background = color;
        toast.style.display = "block";

        clearTimeout(toast._timeoutId);
        toast._timeoutId = setTimeout(() => {
            toast.style.display = "none";
        }, 2000);
    }
}

function renderPreview(containerId, imagenes) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = "";

    imagenes.forEach((imagen, index) => {
        const url = typeof imagen === "string" ? imagen : (imagen.urlImagen || imagen.UrlImagen || "");
        const div = document.createElement("div");
        div.style.position = "relative";
        div.style.display = "inline-block";
        div.style.margin = "5px";
        div.draggable = true;

        div.addEventListener("dragstart", () => { indiceArrastrado = index; });
        div.addEventListener("dragover", (e) => { e.preventDefault(); });
        div.addEventListener("drop", (e) => {
            e.preventDefault();
            if (indiceArrastrado === null || indiceArrastrado === index) return;
            [imagenes[indiceArrastrado], imagenes[index]] = [imagenes[index], imagenes[indiceArrastrado]];
            renderPreview(containerId, imagenes);
            indiceArrastrado = null;
        });

        div.innerHTML = `
            <img src="${url}" style="width:80px; height:80px; object-fit:cover; border-radius:8px; border:1px solid #ddd; cursor:move;" />
            <button type="button" style="position:absolute; top:-8px; right:-8px; background:red; color:white; border:none; border-radius:50%; width:20px; height:20px; font-size:12px; cursor:pointer;">×</button>
        `;

        div.querySelector("button").onclick = () => {
            imagenes.splice(index, 1);
            renderPreview(containerId, imagenes);
        };
        container.appendChild(div);
    });
}


let carrito = JSON.parse(localStorage.getItem("carrito_fractalica")) || [];


function sincronizarCarritoConCatalogo(productos) {

    if (
        !Array.isArray(carrito) ||
        carrito.length === 0 ||
        !Array.isArray(productos)
    ) {
        return;
    }

    // Crear un índice de variantes por ID
    const variantesPorId = new Map();

    productos.forEach(producto => {

        const variantes =
            producto.variantes ||
            producto.Variantes ||
            [];

        variantes.forEach(variante => {

            const idVariante = Number(
                variante.id ?? variante.Id
            );

            if (Number.isFinite(idVariante)) {
                variantesPorId.set(idVariante, variante);
            }
        });
    });

    // Sincronizar los productos guardados en el carrito
    carrito.forEach(item => {

        const variante = variantesPorId.get(
            Number(item.id)
        );

        if (!variante) {
            console.warn(
                "No se encontró la variante del carrito:",
                item.id
            );
            return;
        }

        // Actualizar precio solo si el catálogo proporciona
        // un importe válido. Nunca reemplazarlo por null.
        const precioActual =
            variante.precio ?? variante.Precio;

        if (
            precioActual !== null &&
            precioActual !== undefined &&
            precioActual !== "" &&
            Number.isFinite(Number(precioActual))
        ) {
            item.precio = Number(precioActual);
        }

        // Actualizar visibilidad individual
        const mostrarPrecio =
            variante.mostrarPrecio ??
            variante.MostrarPrecio;

        if (
            mostrarPrecio !== null &&
            mostrarPrecio !== undefined
        ) {
            item.mostrarPrecio =
                typeof mostrarPrecio === "boolean"
                    ? mostrarPrecio
                    : ["true", "1"].includes(
                        String(mostrarPrecio).toLowerCase()
                    );
        } else if (typeof item.mostrarPrecio !== "boolean") {
            item.mostrarPrecio = true;
        }

    });

    // Guardar los datos sincronizados sin alterar cantidades
    localStorage.setItem(
        "carrito_fractalica",
        JSON.stringify(carrito)
    );

    // Actualizar la presentación del carrito
    actualizarBadgeYDropdown();
}


function cambiarCantidadHTML(id, delta) {
    const display = document.getElementById(`cant-display-${id}`);
    if (display) {
        let current = parseInt(display.innerText) || 1;
        current += delta;
        if (current < 1) current = 1;
        display.innerText = current;
    }
}


function agregarAlCarritoDirecto(
    id,
    nombre,
    precio,
    urlsArray,
    cantidadAAgregar = 1
) {
    const imagenesValidas =
        Array.isArray(urlsArray)
            ? urlsArray.filter(url => url && url.trim() !== '')
            : [];

    // =====================================================
    // BUSCAR LA VARIANTE COMPLETA
    // =====================================================

    let varianteEncontrada = null;
    let productoEncontrado = null;

    if (window.productosAgrupados) {

        for (const producto of window.productosAgrupados) {

            const variantes =
                producto.variantes ||
                producto.Variantes ||
                [];

            const variante = variantes.find(v =>
                Number(v.id ?? v.Id) === Number(id)
            );

            if (variante) {
                varianteEncontrada = variante;
                productoEncontrado = producto;
                break;
            }
        }
    }

    // =====================================================
    // DATOS DE LA VARIANTE
    // =====================================================

    const datosProducto = {

        id: id,

        nombre: nombre,

        precio:
            parseFloat(
                varianteEncontrada?.precio ?? precio
            ) || 0,

        // VISIBILIDAD INDIVIDUAL DEL PRECIO
        mostrarPrecio:
            varianteEncontrada?.mostrarPrecio ??
            varianteEncontrada?.MostrarPrecio ??
            true,

        cantidad: cantidadAAgregar,

        imagenes: imagenesValidas,

        // DATOS NECESARIOS PARA detalle_pedidos

        codigoProducto:
            varianteEncontrada?.codigo_Producto ||
            productoEncontrado?.codigo_Producto ||
            null,

        tipoEquipo:
            productoEncontrado?.tipo_Equipo ||
            varianteEncontrada?.tipo_Equipo ||
            null,

        marca:
            productoEncontrado?.marca ||
            varianteEncontrada?.marca ||
            null,

        modelo:
            productoEncontrado?.modelo ||
            varianteEncontrada?.modelo ||
            null,

        color:
            varianteEncontrada?.color ||
            null,

        descripcion:
            varianteEncontrada?.descripcion ||
            null,

        descuento:
            parseFloat(
                varianteEncontrada?.descuento ?? 0
            ) || 0
    };

    // =====================================================
    // VERIFICAR SI YA EXISTE
    // =====================================================

    const existe = carrito.find(
        prod => Number(prod.id) === Number(id)
    );

    if (existe) {

        existe.cantidad += cantidadAAgregar;

        existe.precio = datosProducto.precio;

        existe.mostrarPrecio = datosProducto.mostrarPrecio;

        existe.codigoProducto = datosProducto.codigoProducto;
        existe.tipoEquipo = datosProducto.tipoEquipo;
        existe.marca = datosProducto.marca;
        existe.modelo = datosProducto.modelo;
        existe.color = datosProducto.color;
        existe.descripcion = datosProducto.descripcion;
        existe.descuento = datosProducto.descuento;

        if (
            (!existe.imagenes ||
                existe.imagenes.length === 0) &&
            imagenesValidas.length > 0
        ) {
            existe.imagenes = imagenesValidas;
        }

    } else {

        carrito.push(datosProducto);
    }

    // =====================================================
    // GUARDAR
    // =====================================================

    guardarYActualizarCarrito();

    mostrarToast("¡Producto agregado!");
}



function agregarAlCarrito(id, nombre, precio) {
    agregarAlCarritoDirecto(id, nombre, precio, [], 1);
}

function guardarYActualizarCarrito() {
    localStorage.setItem("carrito_fractalica", JSON.stringify(carrito));
    actualizarBadgeYDropdown();
}

function actualizarBadgeYDropdown() {
    const badge = document.getElementById("cart-badge");
    const container = document.getElementById("carrito-items");
    const totalSpan = document.getElementById("carrito-total");

    const containerModal = document.getElementById("carrito-items-modal");
    const totalSpanModal = document.getElementById("carrito-total-modal");

    const totalCantidad = carrito.reduce((acc, item) => acc + item.cantidad, 0);
    const totalPrecio = carrito.reduce((acc, item) => acc + (item.precio * item.cantidad), 0);

    // ==========================================
    // DETERMINAR MODO COMPRA O COTIZACIÓN
    // ==========================================

    const modoCotizacion =
        !mostrarPreciosGeneral ||
        carrito.some(item => !(item.mostrarPrecio ?? true));

    const mostrarTotalGeneral = !modoCotizacion;

    // ==========================================
    // ACTUALIZAR TEXTOS DEL MODAL DEL CARRITO
    // ==========================================

    const tituloModal = document.getElementById("carrito-titulo-modal");
    const subtituloModal = document.getElementById("carrito-subtitulo-modal");
    const tipoResumen = document.getElementById("carrito-tipo-resumen");
    const notaModal = document.getElementById("carrito-nota-modal");
    const textoBoton = document.getElementById("carrito-btn-text");

    if (tituloModal) {
        tituloModal.innerText = modoCotizacion
            ? "Productos a cotizar"
            : "Mi carrito";
    }

    if (subtituloModal) {
        subtituloModal.innerText = modoCotizacion
            ? "Revisa tus productos antes de cotizar"
            : "Revisa tus productos antes de comprar";
    }

    if (tipoResumen) {
        tipoResumen.innerText = modoCotizacion
            ? "Productos a cotizar"
            : "Productos a comprar";
    }

    if (notaModal) {
        notaModal.innerText = modoCotizacion
            ? "Revisa las cantidades antes de cotizar."
            : "Revisa las cantidades antes de continuar.";
    }

    if (textoBoton) {
        textoBoton.innerText = modoCotizacion
            ? "Proceder con la cotización"
            : "Proceder con la compra";
    }

    // ==========================================
    // ACTUALIZAR TEXTOS DEL CARRITO
    // ==========================================



    if (badge) {
        if (totalCantidad > 0) {
            badge.innerText = totalCantidad;
            badge.style.display = "block";
        } else {
            badge.style.display = "none";
        }
    }

    const cantSpan = document.getElementById("carrito-cantidad-total");
    if (cantSpan) {
        cantSpan.innerText = `${totalCantidad} ${totalCantidad === 1 ? 'producto' : 'productos'}`;
    }

    const cantSpanModal = document.getElementById("carrito-cantidad-total-modal");
    if (cantSpanModal) {
        cantSpanModal.innerText = `${totalCantidad} ${totalCantidad === 1 ? 'producto' : 'productos'}`;
    }

    const generarHTMLItem = (item, esModal = false) => {

        const imagenUrl = (item.imagenes && item.imagenes.length > 0) ? item.imagenes[0] : 'https://images.placeholders.dev/?width=150&height=150&text=Sin+Imagen&bgColor=%23f0f0f0';

        const clickZoomAction = esModal
            ? `onclick="abrirZoomDesdeCarrito(${item.id})"`
            : `onclick="abrirZoomDesdeCarrito(${item.id}); event.stopPropagation();"`;

        const stopProp = !esModal ? 'event.stopPropagation();' : '';

        const subtotalItem = item.precio * item.cantidad;

        const mostrarPrecioItem =
            mostrarPreciosGeneral && (item.mostrarPrecio ?? true);


        return `
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; border-bottom: 1px dashed #eee; padding-bottom: 10px;">
                
                <div style="display: flex; align-items: center; gap: 10px; max-width: 55%; cursor: pointer;" ${clickZoomAction}>
                    <img src="${imagenUrl}" 
                         style="width: 45px; height: 45px; object-fit: cover; border-radius: 6px; border: 1px solid #ddd;" 
                         onerror="this.onerror=null; this.src='https://images.placeholders.dev/?width=45&height=45&text=Error';" />
                    <div style="overflow: hidden; line-height: 1.3;">
                        <strong style="display: block; font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: #0056b3;">${item.nombre}</strong>
                        
                        ${mostrarPrecioItem ? `
    <span style="font-size: 11px; color: #666; display: block;">
        P/U: S/. ${item.precio.toFixed(2)}
    </span>
    <strong style="font-size: 12px; color: #28a745; display: block;">
        Total: S/. ${subtotalItem.toFixed(2)}
    </strong>
` : ''}
                    </div>
                </div>
                
                <div style="display: flex; align-items: center; gap: 8px;">
                    
                    <div style="display: flex; flex-direction: column; align-items: center; gap: 2px;">
                        <span style="font-size: 10px; color: #777; font-weight: bold; text-transform: uppercase;">Cant.</span>
                        
                        <div style="display: inline-flex; align-items: center; border: 1px solid #ced4da; border-radius: 4px; overflow: hidden; background: #fff; height: 26px;">
                            <button onclick="cambiarCantidadCarrito(${item.id}, -1); ${stopProp}" 
                                    style="border: none; background: #f8f9fa; width: 22px; height: 100%; cursor: pointer; font-weight: bold; font-size: 11px; color: #333; padding: 0;">
                                -
                            </button>
                            <span style="min-width: 24px; text-align: center; font-weight: bold; font-size: 12px; color: #333; line-height: 24px;">
                                ${item.cantidad}
                            </span>
                            <button onclick="cambiarCantidadCarrito(${item.id}, 1); ${stopProp}" 
                                    style="border: none; background: #f8f9fa; width: 22px; height: 100%; cursor: pointer; font-weight: bold; font-size: 11px; color: #333; padding: 0;">
                                +
                            </button>
                        </div>
                    </div>

                   

<button type="button"
        onclick="eliminarDelCarrito(${item.id}); ${stopProp}"
        aria-label="Quitar producto"
        title="Quitar producto"
        style="
            box-sizing: border-box;
            border: none;
            background: #ff0094;
            color: white;
            border-radius: 50%;
            width: 24px;
            height: 24px;
            min-width: 24px;
            padding: 0;
            margin-top: 12px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
            cursor: pointer;
            line-height: 0;
        ">
    <svg xmlns="http://www.w3.org/2000/svg"
         width="12"
         height="12"
         viewBox="0 0 24 24"
         fill="none"
         stroke="currentColor"
         stroke-width="2.5"
         stroke-linecap="round"
         stroke-linejoin="round"
         style="display:block; flex-shrink:0;">
        <path d="M18 6 6 18"/>
        <path d="m6 6 12 12"/>
    </svg>
</button>

                </div>

            </div>
        `;
    };

    // Actualizar Dropdown HTML
    if (container) {
        if (carrito.length === 0) {
            container.innerHTML = `<p style="color: #888; text-align: center; margin: 15px 0;">El carrito está vacío.</p>`;
        } else {
            container.innerHTML = carrito.map(item => generarHTMLItem(item, false)).join('');
        }
    }

    // Actualizar Modal del Carrito HTML (Ubicado en el Layout)
    if (containerModal) {
        if (carrito.length === 0) {
            containerModal.innerHTML = `<p style="color: #888; text-align: center; margin: 30px 0;">Tu carrito está vacío actualmente.</p>`;
        } else {
            containerModal.innerHTML = carrito.map(item => generarHTMLItem(item, true)).join('');
        }
    }


    if (totalSpan) {
        totalSpan.parentElement.style.display =
            mostrarTotalGeneral ? "flex" : "none";

        totalSpan.innerText = mostrarTotalGeneral
            ? `S/. ${totalPrecio.toFixed(2)}`
            : "";
    }

    if (totalSpanModal) {
        totalSpanModal.parentElement.style.display =
            mostrarTotalGeneral ? "flex" : "none";

        totalSpanModal.innerText = mostrarTotalGeneral
            ? `S/. ${totalPrecio.toFixed(2)}`
            : "";
    }

}

function abrirZoomDesdeCarrito(id) {

    const itemCarrito = carrito.find(prod => prod.id === id);

    if (!itemCarrito) {
        mostrarToast(
            "No se encontró el producto en el carrito.",
            "#ff4d4d"
        );
        return;
    }

    // =====================================================
    // BUSCAR LA VARIANTE COMPLETA EN LOS PRODUCTOS CARGADOS
    // =====================================================

    let productoCompleto = null;
    let varianteEncontrada = null;
    let varianteIndex = 0;

    if (window.productosAgrupados) {

        for (const producto of window.productosAgrupados) {

            const variantes =
                producto.variantes ||
                producto.Variantes ||
                [];

            const index = variantes.findIndex(
                variante => variante.id === id
            );

            if (index !== -1) {

                productoCompleto = producto;
                varianteEncontrada = variantes[index];
                varianteIndex = index;

                break;
            }
        }
    }

    // =====================================================
    // SI ENCONTRAMOS EL PRODUCTO COMPLETO
    // =====================================================

    if (productoCompleto && varianteEncontrada) {

        const itemZoom = {

            ...productoCompleto,

            // Datos de la variante seleccionada
            id: varianteEncontrada.id,

            color: varianteEncontrada.color,

            precio: varianteEncontrada.precio,

            precio_Antes:
                varianteEncontrada.precio_Antes,

            descuento:
                varianteEncontrada.descuento,

            estado:
                varianteEncontrada.estado,

            descripcion:
                varianteEncontrada.descripcion,

            descripcion1:
                varianteEncontrada.descripcion1,

            garantia:
                varianteEncontrada.garantia,

            codigo_Producto:
                varianteEncontrada.codigo_Producto ||
                productoCompleto.codigo_Producto,

            url_Equipo:
                varianteEncontrada.url_Equipo,

            url1:
                varianteEncontrada.url1,

            url2:
                varianteEncontrada.url2,

            url3:
                varianteEncontrada.url3,

            // IMPORTANTE
            variantes:
                productoCompleto.variantes ||
                productoCompleto.Variantes ||
                [],

            varianteSeleccionadaIndex:
                varianteIndex
        };


        // =================================================
        // CERRAR CARRITO
        // =================================================

        $('#modalCarrito').modal('hide');


        // =================================================
        // ABRIR EL ZOOM COMPLETO
        // =================================================

        setTimeout(() => {

            abrirZoom(itemZoom);

        }, 300);

        return;
    }


    // =====================================================
    // FALLBACK
    // =====================================================
    // Si por alguna razón productosAgrupados todavía
    // no contiene el producto, mostramos al menos
    // la información básica del carrito.

    if (itemCarrito.imagenes &&
        itemCarrito.imagenes.length > 0) {

        $('#modalCarrito').modal('hide');

        setTimeout(() => {

            const itemFallback = {

                id: itemCarrito.id,

                nombre: itemCarrito.nombre,

                marca: itemCarrito.nombre,

                modelo: "",

                precio: itemCarrito.precio,

                url_Equipo:
                    itemCarrito.imagenes[0],

                url1:
                    itemCarrito.imagenes[1],

                url2:
                    itemCarrito.imagenes[2],

                url3:
                    itemCarrito.imagenes[3],

                variantes: []

            };

            abrirZoom(itemFallback);

        }, 300);

    } else {

        mostrarToast(
            "Este producto no contiene imágenes para visualizar.",
            "#ff4d4d"
        );
    }
}

/////////////////////////////////////////////////////////////////////////////////////////////
// Eliminar un elemento del carrito
function eliminarDelCarrito(id) {
    carrito = carrito.filter(item => item.id !== id);
    guardarYActualizarCarrito();
}

// Mostrar/Ocultar el dropdown del carrito
function toggleCarritoMenu() {
    const dropdown = document.getElementById("carrito-dropdown");
    if (dropdown) {
        dropdown.style.display = dropdown.style.display === "none" ? "block" : "none";
    }
}

// Cerrar el carrito si se hace clic afuera de él
document.addEventListener("click", function (event) {
    const dropdown = document.getElementById("carrito-dropdown");
    const cartButton = event.target.closest("button");

    if (dropdown && dropdown.style.display === "block") {
        // Si no se hizo clic dentro del dropdown ni en el botón del carrito
        if (!dropdown.contains(event.target) && (!cartButton || !cartButton.onclick.toString().includes("toggleCarritoMenu"))) {
            dropdown.style.display = "none";
        }
    }
});

// Inicializar el renderizado al cargar la página
document.addEventListener("DOMContentLoaded", function () {
    actualizarBadgeYDropdown();
});

// Función para abrir el modal del carrito (Bootstrap 4 / jQuery)
function abrirModalCarrito() {

    actualizarBadgeYDropdown();

    $('#modalCarrito').modal('show');
}


///////////////////////////////////////////



// Modificar la cantidad directamente de un producto ya agregado al carrito
function cambiarCantidadCarrito(id, delta) {
    const item = carrito.find(prod => prod.id === id);
    if (item) {
        item.cantidad += delta;

        // Si la cantidad baja de 1, puedes decidir si dejarla en 1 o eliminar el producto.
        // En este caso lo dejamos en mínimo 1 (el usuario usa la "X" para eliminar).
        if (item.cantidad < 1) {
            item.cantidad = 1;
        }

        guardarYActualizarCarrito();
    }
}


// Abre el modal de Checkout, traspasando el monto final y cerrando el carrito
function abrirCheckout() {
    if (carrito.length === 0) {
        mostrarToast("Tu carrito está vacío.", "#ff4d4d");
        return;
    }

    // Calcular monto final actual
    const totalPrecio = carrito.reduce((acc, item) => acc + (item.precio * item.cantidad), 0);
    document.getElementById("chkMontoFinal").innerText = `S/. ${totalPrecio.toFixed(2)}`;

    // Cerrar modal del carrito y abrir el checkout usando jQuery (Bootstrap 4)
    $('#modalCarrito').modal('hide');

    // Un pequeño delay para evitar conflictos de animación de modals
    setTimeout(() => {
        $('#modalCheckout').modal('show');
    }, 300);
}

// Acción al enviar el formulario del checkout
async function procesarCompra(event) {

    event.preventDefault();

    // =====================================================
    // 1. VALIDAR CARRITO
    // =====================================================

    if (!Array.isArray(carrito) || carrito.length === 0) {

        mostrarToast(
            "No se puede registrar el pedido porque el carrito está vacío.",
            "#ff4d4d"
        );

        return;
    }


    // =====================================================
    // 2. VALIDAR FORMULARIO
    // =====================================================

    const formulario =
        document.getElementById("formCheckout");

    if (!formulario) {

        mostrarToast(
            "No se encontró el formulario de pedido.",
            "#ff4d4d"
        );

        return;
    }


    if (!formulario.checkValidity()) {

        formulario.reportValidity();

        return;
    }


    // =====================================================
    // 3. EVITAR DOBLE ENVÍO
    // =====================================================

    const botonEnviar =
        formulario.querySelector('button[type="submit"]');

    if (botonEnviar) {

        if (botonEnviar.dataset.procesando === "true") {
            return;
        }

        botonEnviar.dataset.procesando = "true";

        botonEnviar.disabled = true;

        botonEnviar.innerText = "Registrando pedido...";
    }


    try {

        // =================================================
        // 4. DATOS DEL CLIENTE
        // =================================================

        const datosCliente = {

            nombres:
                document.getElementById("chkNombres").value.trim(),

            apellidos:
                document.getElementById("chkApellidos").value.trim(),

            dni:
                document.getElementById("chkDni").value.trim(),

            celular:
                document.getElementById("chkCelular").value.trim(),

            correo:
                document.getElementById("chkCorreo").value.trim(),

            region:
                document.getElementById("chkRegion").value.trim(),

            provincia:
                document.getElementById("chkProvincia").value.trim(),

            distrito:
                document.getElementById("chkDistrito").value.trim(),

            direccion:
                document.getElementById("chkDireccion").value.trim(),

            notaCliente:
                document.getElementById("chkNotaCliente").value.trim()
        };


        // =================================================
        // 5. CONSTRUIR DETALLES DEL PEDIDO
        // =================================================

        const detalles = carrito.map(item => {

            const cantidad =
                parseInt(item.cantidad) || 0;

            const precioUnitario =
                parseFloat(item.precio) || 0;

            const descuento =
                parseFloat(item.descuento) || 0;

            if (cantidad <= 0) {

                throw new Error(
                    `Cantidad inválida para el producto: ${item.nombre}`
                );
            }

            if (precioUnitario < 0) {

                throw new Error(
                    `Precio inválido para el producto: ${item.nombre}`
                );
            }

            if (descuento < 0) {

                throw new Error(
                    `Descuento inválido para el producto: ${item.nombre}`
                );
            }


            // El backend volverá a calcular este valor.
            // Aquí solamente lo enviamos como referencia.

            const subtotal =
                (cantidad * precioUnitario) - descuento;


            if (subtotal < 0) {

                throw new Error(
                    `El subtotal no puede ser negativo: ${item.nombre}`
                );
            }


            return {

                id_Producto:
                    parseInt(item.id) || 0,

                codigo_Producto:
                    item.codigoProducto || null,

                tipo_Equipo:
                    item.tipoEquipo || null,

                marca:
                    item.marca || null,

                modelo:
                    item.modelo || null,

                color:
                    item.color || null,

                descripcion:
                    item.descripcion || null,

                cantidad:
                    cantidad,

                precio_Unitario:
                    precioUnitario,

                descuento:
                    descuento,

                subtotal:
                    subtotal
            };
        });


        // =================================================
        // 6. CALCULAR TOTAL
        // =================================================

        const totalPedido =
            detalles.reduce(
                (total, detalle) =>
                    total + detalle.subtotal,
                0
            );


        // =================================================
        // 7. CONSTRUIR PEDIDOSMODEL
        // =================================================

        const pedido = {

            id_Pedido: 0,

            cod_Pedido: null,

            nombres_Pedido:
                datosCliente.nombres,

            apellidos_Pedido:
                datosCliente.apellidos,

            dni_Pedido:
                datosCliente.dni,

            celular_Pedido:
                datosCliente.celular,

            correo_Pedido:
                datosCliente.correo,

            region_Pedido:
                datosCliente.region,

            provincia_Pedido:
                datosCliente.provincia,

            distrito_Pedido:
                datosCliente.distrito,

            direccion_Pedido:
                datosCliente.direccion,

            notaCliente_Pedido:
                datosCliente.notaCliente || null,

            total_Pedido:
                totalPedido,

            estado_Pedido:
                "PENDIENTE",

            estado_Pago_Pedido:
                "PENDIENTE",

            ticket_Pedido:
                null,

            usuario_Registra:
                null,

            detalles:
                detalles
        };



        // =================================================
        // 8. ENVIAR A LA API DE RENDER
        // =================================================

        const response = await fetch(
            "https://mi-proyecto1-2.onrender.com/api/Pedidos",
            {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify(pedido)
            }
        );


        // =================================================
        // 9. LEER RESPUESTA
        // =================================================

        let resultado = null;

        try {

            resultado = await response.json();

        } catch {

            resultado = null;
        }



        // =================================================
        // 10. NUNCA CONSIDERAR 404/400/500 COMO ÉXITO
        // =================================================

        if (!response.ok) {

            const mensajeAPI =
                resultado?.message ||
                `No se pudo registrar el pedido. Código HTTP: ${response.status}`;

            throw new Error(mensajeAPI);
        }


        // =================================================
        // 11. VALIDAR RESPUESTA DEL BACKEND
        // =================================================

        if (!resultado || resultado.success !== true) {

            throw new Error(
                resultado?.message ||
                "La API no confirmó el registro del pedido."
            );
        }


        // =================================================
        // 12. AQUÍ SÍ EL PEDIDO FUE REGISTRADO
        // =================================================


        mostrarToast(
            `¡Pedido ${resultado.cod_pedido || ""} registrado correctamente!`,
            "#28a745"
        );


        // =================================================
        // 13. SOLO AHORA VACIAR EL CARRITO
        // =================================================

        carrito = [];

        guardarYActualizarCarrito();


        // =================================================
        // 14. LIMPIAR FORMULARIO
        // =================================================

        formulario.reset();


        // =================================================
        // 15. CERRAR CHECKOUT
        // =================================================

        $('#modalCheckout').modal('hide');


    } catch (error) {

        // =================================================
        // ERROR
        // =================================================

        console.error(
            "Error al registrar pedido:",
            error
        );


        // IMPORTANTE:
        // NO SE VACÍA EL CARRITO.
        // NO SE MUESTRA MENSAJE DE ÉXITO.

        mostrarToast(
            error.message ||
            "No se pudo registrar el pedido. Inténtelo nuevamente.",
            "#ff4d4d"
        );


    } finally {

        // =================================================
        // RESTAURAR BOTÓN
        // =================================================

        if (botonEnviar) {

            botonEnviar.dataset.procesando = "false";

            botonEnviar.disabled = false;

            botonEnviar.innerText =
                "Finalizar Pedido";
        }
    }
}





// Estructura de datos para Región -> Provincia -> Distrito (puedes ampliarla)
const ubigeoPeru = {
    "Lima": {
        "Lima": [
            "Miraflores", "San Isidro", "Santiago de Surco", "La Molina",
            "San Borja", "Lince", "Jesús María", "Magdalena del Mar",
            "San Miguel", "Barranco", "Chorrillos", "Ate", "Santa Anita",
            "La Victoria", "Breña", "Lima (Cercado)", "Los Olivos",
            "San Martín de Porres", "Comas", "Villa María del Triunfo", "Villa El Salvador"
        ],
        "Cañete": ["San Vicente de Cañete", "Imperial", "Mala", "Asia", "Chilca"],
        "Huaral": ["Huaral", "Chancay"]
    },
    "Ayacucho": {
        "Huamanga": ["Ayacucho", "San Juan Bautista", "Carmen Alto", "Magdalena"],
        "VilcasHuamán": ["VilcasHuamán", "Vischongo"]
    }
};

// Inicializar selectores cuando el documento esté listo
document.addEventListener("DOMContentLoaded", function () {
    const selectRegion = document.getElementById("chkRegion");
    const selectProvincia = document.getElementById("chkProvincia");
    const selectDistrito = document.getElementById("chkDistrito");

    if (!selectRegion || !selectProvincia || !selectDistrito) return;

    // 1. Cargar Regiones
    for (const region in ubigeoPeru) {
        let opt = document.createElement("option");
        opt.value = region;
        opt.textContent = region;
        selectRegion.appendChild(opt);
    }

    // 2. Evento al cambiar Región
    selectRegion.addEventListener("change", function () {
        const regionSel = this.value;

        // Limpiar y deshabilitar provincia y distrito
        selectProvincia.innerHTML = '<option value="">Seleccione...</option>';
        selectProvincia.disabled = true;
        selectDistrito.innerHTML = '<option value="">Seleccione...</option>';
        selectDistrito.disabled = true;

        if (regionSel && ubigeoPeru[regionSel]) {
            // Cargar provincias correspondientes
            for (const provincia in ubigeoPeru[regionSel]) {
                let opt = document.createElement("option");
                opt.value = provincia;
                opt.textContent = provincia;
                selectProvincia.appendChild(opt);
            }
            selectProvincia.disabled = false;
        }
    });

    // 3. Evento al cambiar Provincia
    selectProvincia.addEventListener("change", function () {
        const regionSel = selectRegion.value;
        const provinciaSel = this.value;

        // Limpiar y deshabilitar distrito
        selectDistrito.innerHTML = '<option value="">Seleccione...</option>';
        selectDistrito.disabled = true;

        if (regionSel && provinciaSel && ubigeoPeru[regionSel][provinciaSel]) {
            // Cargar distritos correspondientes
            const distritos = ubigeoPeru[regionSel][provinciaSel];
            distritos.forEach(distrito => {
                let opt = document.createElement("option");
                opt.value = distrito;
                opt.textContent = distrito;
                selectDistrito.appendChild(opt);
            });
            selectDistrito.disabled = false;
        }
    });
});

// =====================================================
// NAVEGACIÓN DEL ZOOM CON TECLADO
// =====================================================


// =====================================================
// VISOR GRANDE DE IMÁGENES
// =====================================================

let imagenesVisorGrande = [];
let indiceVisorGrande = 0;


// =====================================================
// ABRIR VISOR
// =====================================================

function abrirImagenGrandeZoom(
    url,
    imagenes = [],
    indice = 0
) {

    const visor =
        document.getElementById(
            "visorImagenGrande"
        );

    const imagen =
        document.getElementById(
            "imagenGrandeZoom"
        );

    if (!visor || !imagen) return;


    // ==========================================
    // GUARDAR TODAS LAS IMÁGENES
    // ==========================================

    imagenesVisorGrande =
        Array.isArray(imagenes) &&
            imagenes.length > 0
            ? imagenes
            : [url];


    // ==========================================
    // DETERMINAR ÍNDICE
    // ==========================================

    indiceVisorGrande =
        parseInt(indice) || 0;


    if (
        indiceVisorGrande < 0 ||
        indiceVisorGrande >=
        imagenesVisorGrande.length
    ) {

        indiceVisorGrande = 0;

    }


    // ==========================================
    // MOSTRAR IMAGEN
    // ==========================================

    imagen.src =
        imagenesVisorGrande[
        indiceVisorGrande
        ];


    // ==========================================
    // MOSTRAR VISOR
    // ==========================================

    visor.classList.add("activo");


    // ==========================================
    // BLOQUEAR SCROLL
    // ==========================================

    document.body.style.overflow =
        "hidden";


    // ==========================================
    // ACTUALIZAR FLECHAS
    // ==========================================

    actualizarFlechasVisorGrande();

}


// =====================================================
// CERRAR VISOR
// =====================================================

function cerrarImagenGrandeZoom() {

    const visor =
        document.getElementById(
            "visorImagenGrande"
        );

    const imagen =
        document.getElementById(
            "imagenGrandeZoom"
        );

    if (!visor) return;


    visor.classList.remove(
        "activo"
    );


    if (imagen) {

        imagen.src = "";

    }


    imagenesVisorGrande = [];

    indiceVisorGrande = 0;


    // Restaurar scroll

    document.body.style.overflow = "";

}


// =====================================================
// MOSTRAR IMAGEN ANTERIOR
// =====================================================

function imagenAnteriorVisorGrande() {

    if (
        imagenesVisorGrande.length <= 1
    ) {
        return;
    }


    indiceVisorGrande--;


    if (
        indiceVisorGrande < 0
    ) {

        indiceVisorGrande =
            imagenesVisorGrande.length - 1;

    }


    actualizarImagenVisorGrande();

}


// =====================================================
// MOSTRAR IMAGEN SIGUIENTE
// =====================================================

function imagenSiguienteVisorGrande() {

    if (
        imagenesVisorGrande.length <= 1
    ) {
        return;
    }


    indiceVisorGrande++;


    if (
        indiceVisorGrande >=
        imagenesVisorGrande.length
    ) {

        indiceVisorGrande = 0;

    }


    actualizarImagenVisorGrande();

}


// =====================================================
// ACTUALIZAR IMAGEN
// =====================================================

function actualizarImagenVisorGrande() {

    const imagen =
        document.getElementById(
            "imagenGrandeZoom"
        );

    if (!imagen) return;

    if (
        !imagenesVisorGrande[
        indiceVisorGrande
        ]
    ) {
        return;
    }


    imagen.src =
        imagenesVisorGrande[
        indiceVisorGrande
        ];


    actualizarFlechasVisorGrande();

}




function actualizarFlechasVisorGrande() {

    const anterior =
        document.getElementById(
            "visorImagenAnterior"
        );

    const siguiente =
        document.getElementById(
            "visorImagenSiguiente"
        );


    const mostrar =
        imagenesVisorGrande.length > 1;


    if (anterior) {

        anterior.style.display =
            mostrar
                ? "flex"
                : "none";

    }


    if (siguiente) {

        siguiente.style.display =
            mostrar
                ? "flex"
                : "none";

    }

}



document.addEventListener(
    "DOMContentLoaded",
    function () {

        const cerrar =
            document.getElementById(
                "cerrarImagenGrande"
            );

        const anterior =
            document.getElementById(
                "visorImagenAnterior"
            );

        const siguiente =
            document.getElementById(
                "visorImagenSiguiente"
            );

        const visor =
            document.getElementById(
                "visorImagenGrande"
            );


        // X

        if (cerrar) {

            cerrar.addEventListener(
                "click",
                function (e) {

                    e.stopPropagation();

                    cerrarImagenGrandeZoom();

                }
            );

        }


        // Flecha izquierda

        if (anterior) {

            anterior.addEventListener(
                "click",
                function (e) {

                    e.stopPropagation();

                    imagenAnteriorVisorGrande();

                }
            );

        }


        // Flecha derecha

        if (siguiente) {

            siguiente.addEventListener(
                "click",
                function (e) {

                    e.stopPropagation();

                    imagenSiguienteVisorGrande();

                }
            );

        }


        // Clic en fondo

        if (visor) {

            visor.addEventListener(
                "click",
                function (e) {

                    if (
                        e.target === visor
                    ) {

                        cerrarImagenGrandeZoom();

                    }

                }
            );

        }

    }
);



document.addEventListener("click", function (e) {

    const visor =
        document.getElementById("visorImagenGrande");

    if (!visor) return;

    if (
        visor.classList.contains("activo") &&
        (
            e.target === visor ||
            e.target.id === "imagenGrandeZoom"
        )
    ) {
        cerrarImagenGrandeZoom();
    }

});




document.addEventListener("keydown", function (event) {

    // =================================================
    // ESC
    // =================================================

    if (event.key === "Escape") {

        const visorGrande =
            document.getElementById("visorImagenGrande");

        if (
            visorGrande &&
            visorGrande.classList.contains("activo")
        ) {

            event.preventDefault();

            cerrarImagenGrandeZoom();

            return;
        }

        return;
    }


    // =================================================
    // SOLO FLECHAS
    // =================================================

    if (
        event.key !== "ArrowLeft" &&
        event.key !== "ArrowRight"
    ) {
        return;
    }


    // =================================================
    // PRIMERO: VISOR GRANDE
    // =================================================

    const visorGrande =
        document.getElementById("visorImagenGrande");


    if (
        visorGrande &&
        visorGrande.classList.contains("activo")
    ) {

        event.preventDefault();
        event.stopPropagation();


        if (event.key === "ArrowLeft") {

            imagenAnteriorVisorGrande();

        } else if (event.key === "ArrowRight") {

            imagenSiguienteVisorGrande();

        }


        return;
    }


    // =================================================
    // SEGUNDO: MODAL ZOOM
    // =================================================

    const modalZoom =
        document.getElementById("modalZoom");


    if (
        modalZoom &&
        modalZoom.classList.contains("show")
    ) {

        event.preventDefault();
        event.stopPropagation();


        if (event.key === "ArrowLeft") {

            navegarImagenZoom(-1);

        } else if (event.key === "ArrowRight") {

            navegarImagenZoom(1);

        }


        return;
    }

});


document.addEventListener("DOMContentLoaded", function () {

    const boton = document.getElementById(
        "zoom-btn-caracteristicas"
    );

    const seccion = document.getElementById(
        "zoom-caracteristicas-collapse"
    );

    if (!boton || !seccion) return;

    boton.addEventListener("click", function () {

        const estaAbierta = seccion.classList.contains("show");

        if (estaAbierta) {
            seccion.classList.remove("show");
            boton.innerHTML = "☷ Más características ▾";
            boton.setAttribute("aria-expanded", "false");
            return;
        }

        seccion.classList.add("show");
        boton.innerHTML = "☷ Ocultar características ▴";
        boton.setAttribute("aria-expanded", "true");

        // Esperar a que se actualice el tamaño del contenido.
        setTimeout(function () {

            // Desplazar la página hasta las características.
            seccion.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });

        }, 150);

    });

});



function contraerMasCaracteristicas() {

    const boton = document.getElementById(
        "zoom-btn-caracteristicas"
    );

    const seccion = document.getElementById(
        "zoom-caracteristicas-collapse"
    );

    if (seccion) {
        seccion.classList.remove("show");
    }

    if (boton) {
        boton.innerHTML = "☷ Más características ▾";
        boton.setAttribute("aria-expanded", "false");
    }
}



//////////FILTROS INICIO

function obtenerProductosFiltrados(productos) {
    const marcaBuscada = (
        document.getElementById("filtroMarca")?.value || ""
    ).trim().toLowerCase();

    const preciosSeleccionados = [
        ...document.querySelectorAll(
            'input[name="filtroPrecio"]:checked'
        )
    ].map(input => input.value);

    return productos.filter(item => {
        // FILTRO POR MARCA
        const marca = (item.marca || "").trim().toLowerCase();

        if (marcaBuscada && !marca.includes(marcaBuscada)) {
            return false;
        }

        // FILTRO POR PRECIO
        const variantes = item.variantes || item.Variantes || [];

        const coincidePrecio =
            preciosSeleccionados.length === 0 ||
            variantes.some(variante => {
                const precio = Number(variante.precio);

                if (!Number.isFinite(precio)) return false;

                return preciosSeleccionados.some(rango => {
                    switch (rango) {
                        case "menos1000":
                            return precio < 1000;

                        case "1000a5000":
                            return precio >= 1000 && precio <= 5000;

                        case "mas5000":
                            return precio > 5000;

                        default:
                            return false;
                    }
                });
            });

        if (!coincidePrecio) return false;

        return true;
    });
}

//////////FILTROS FIN


document.getElementById("btnAplicarFiltros")
    ?.addEventListener("click", cargarProductos);

document.getElementById("limpiarFiltros")
    ?.addEventListener("click", () => {
        document.getElementById("filtroMarca").value = "";

        document.querySelectorAll(
            '#panelFiltros input[type="checkbox"]'
        ).forEach(input => {
            input.checked = false;
        });

        cargarProductos();
    });




document.addEventListener("DOMContentLoaded", function () {


    const categoriaSelect = document.getElementById("categoria");
    const subcategoriaSelect = document.getElementById("subcategoria");

    let categorias = [];

    // Cargar categorías
    async function cargarCategorias() {

        if (!categoriaSelect || !subcategoriaSelect) return;

        categoriaSelect.innerHTML =
            '<option value="">Cargando categorías...</option>';

        subcategoriaSelect.innerHTML =
            '<option value="">Seleccione una categoría</option>';
        subcategoriaSelect.disabled = true;

        try {
            const respuesta = await fetch(API_CARACTERISTICAS);

            if (!respuesta.ok) {
                throw new Error("No se pudieron cargar las categorías.");
            }

            categorias = await respuesta.json();

            categoriaSelect.innerHTML =
                '<option value="">Seleccione una categoría</option>';

            categorias.forEach(categoria => {
                categoriaSelect.add(new Option(
                    categoria.nombre,
                    categoria.idCategoria
                ));
            });
        } catch (error) {
            console.error("Error al cargar categorías:", error);
            categoriaSelect.innerHTML =
                '<option value="">Error al cargar categorías</option>';
        }
    }

    // Cargar subcategorías según la categoría seleccionada

    if (categoriaSelect && subcategoriaSelect) {
        categoriaSelect.addEventListener("change", function () {
            const idCategoria = Number(this.value);

            subcategoriaSelect.innerHTML =
                '<option value="">Seleccione una subcategoría</option>';
            subcategoriaSelect.disabled = true;

            if (!idCategoria) {
                subcategoriaSelect.innerHTML =
                    '<option value="">Seleccione una categoría</option>';
                return;
            }

            const categoria = categorias.find(
                c => Number(c.idCategoria) === idCategoria
            );

            if (!categoria) return;

            const subcategorias = categoria.subcategorias || [];

            if (subcategorias.length === 0) {
                subcategoriaSelect.innerHTML =
                    '<option value="">No hay subcategorías disponibles</option>';
                return;
            }

            subcategorias.forEach(subcategoria => {
                subcategoriaSelect.add(
                    new Option(subcategoria.nombre, subcategoria.idSubcategoria)
                );
            });

            subcategoriaSelect.disabled = false;
        });
    }


    // Cargar tipos, colores y marcas
    async function cargarLista(endpoint, selectId, textoInicial) {
        const select = document.getElementById(selectId);

        if (!select) {
            console.warn(`No se encontró el elemento #${selectId}`);
            return;
        }

        select.innerHTML =
            '<option value="">Cargando...</option>';

        try {

            const respuesta = await fetch(
                `/Catalogo/ObtenerListaCaracteristicas?endpoint=${encodeURIComponent(endpoint)}`
            );

            if (!respuesta.ok) {
                throw new Error(`Error HTTP ${respuesta.status}`);
            }

            const datos = await respuesta.json();

            select.innerHTML = "";
            select.add(new Option(textoInicial, ""));

            datos.forEach(item => {
                // Conserva el nombre como valor para las columnas
                // de texto que ya utiliza Equipos.
                select.add(new Option(item.nombre, item.nombre));
            });
        } catch (error) {
            console.error(`Error al cargar ${selectId}:`, error);
            select.innerHTML =
                '<option value="">Error al cargar opciones</option>';
        }
    }

    // Ejecutar todas las cargas
    cargarCategorias();



    if (estaLogueado) {
        cargarLista(
            "tiposequipo",
            "tipoEquipo",
            "Seleccione"
        );

        cargarLista(
            "colores",
            "color",
            "Seleccione"
        );

        cargarLista(
            "marcas",
            "marca",
            "Seleccione"
        );
    }

});





const API_CARACTERISTICAS = "/Catalogo/ObtenerCaracteristicas";

let categoriasEditar = [];

async function cargarCaracteristicasEditar() {
    await Promise.all([
        cargarCategoriasEditar(),
        cargarListaEditar("tiposequipo", "editar_tipoEquipo", "Seleccione un tipo"),
        cargarListaEditar("colores", "editar_color", "Seleccione un color"),
        cargarListaEditar("marcas", "editar_marca", "Seleccione una marca")
    ]);
}




async function cargarCategoriasEditar() {
    const select = document.getElementById("editar_categoria");

    if (!select) return;

    try {
        const respuesta = await fetch(API_CARACTERISTICAS);

        if (!respuesta.ok) {
            throw new Error("Error al cargar categorías");
        }

        categoriasEditar = await respuesta.json();

        select.innerHTML =
            '<option value="">Seleccione una categoría</option>';

        categoriasEditar.forEach(categoria => {
            select.add(
                new Option(categoria.nombre, categoria.idCategoria)
            );
        });
    } catch (error) {
        console.error("Error al cargar categorías de edición:", error);

        select.innerHTML =
            '<option value="">Error al cargar categorías</option>';
    }
}



function cargarSubcategoriasEditar(idCategoria, idSubcategoria = null) {
    const select = document.getElementById("editar_subcategoria");

    if (!select) return;

    select.innerHTML =
        '<option value="">Seleccione una subcategoría</option>';

    select.disabled = true;

    if (!idCategoria) {
        select.innerHTML =
            '<option value="">Seleccione una categoría primero</option>';
        return;
    }

    const categoria = categoriasEditar.find(
        c => Number(c.idCategoria) === Number(idCategoria)
    );

    if (!categoria) return;

    const subcategorias = categoria.subcategorias || [];

    subcategorias.forEach(sub => {
        select.add(
            new Option(sub.nombre, sub.idSubcategoria)
        );
    });

    // Seleccionar la subcategoría que ya tiene el equipo.
    if (idSubcategoria !== null && idSubcategoria !== undefined) {
        select.value = String(idSubcategoria);
    }

    select.disabled = subcategorias.length === 0;
}




async function cargarListaEditar(endpoint, selectId, textoInicial) {
    const select = document.getElementById(selectId);

    if (!select) return;

    try {
        const respuesta = await fetch(
            `/Catalogo/ObtenerListaCaracteristicas?endpoint=${encodeURIComponent(endpoint)}`
        );

        if (!respuesta.ok) {
            throw new Error(`Error al cargar ${selectId}`);
        }

        const datos = await respuesta.json();

        select.innerHTML = "";
        select.add(new Option(textoInicial, ""));

        datos.forEach(item => {
            select.add(new Option(item.nombre, item.nombre));
        });
    } catch (error) {
        console.error(`Error al cargar ${selectId}:`, error);

        select.innerHTML =
            '<option value="">Error al cargar opciones</option>';
    }
}



document.addEventListener("DOMContentLoaded", function () {
    const editarCategoria = document.getElementById("editar_categoria");

    if (editarCategoria) {
        editarCategoria.addEventListener("change", function () {
            cargarSubcategoriasEditar(this.value);
        });
    }

    if (estaLogueado) {
        cargarCaracteristicasEditar();
    }
});







/////////////INICIO Cargar por categoría 

let categoriaSeleccionada = null;
let subcategoriaSeleccionada = null;
let tipoEquipoSeleccionado = null;

let categoriaModalSeleccionada = null;

function seleccionarCategoria(idCategoria) {

    // Solo seleccionar la categoría para mostrarla en el modal
    categoriaModalSeleccionada = Number(idCategoria) || null;

}


function seleccionarSubcategoria(idSubcategoria, idCategoria) {

    terminoBusquedaProductos = "";

    const buscador = document.querySelector(
        '.fract-search input[type="search"], .fract-search input'
    );

    if (buscador) buscador.value = "";

    limpiarFiltrosProductos();

    categoriaSeleccionada = Number(idCategoria);
    subcategoriaSeleccionada = Number(idSubcategoria);
    tipoEquipoSeleccionado = null;

    cargarProductos();

    // Cerrar el modal de detalles
    const modal = document.getElementById("modalCategoriasDetalle");

    if (modal) {
        modal.style.display = "none";
    }

    // Cerrar el panel lateral
    const panel = document.getElementById("panelCategoriasLateral");

    if (panel) {
        panel.classList.remove("abierto", "activo", "visible");
        panel.setAttribute("aria-hidden", "true");
        panel.setAttribute("inert", "");
    }

    // Restaurar el desplazamiento vertical
    document.body.classList.remove("categorias-abiertas");
    document.documentElement.style.overflow = "";
    document.body.style.overflow = "";
    document.body.style.position = "";
    document.body.style.width = "";
    document.body.style.height = "";

    actualizarBreadcrumb();
}





function seleccionarTipoEquipo(nombreEquipo, idSubcategoria, idCategoria) {

    terminoBusquedaProductos = "";

    const buscador = document.querySelector(
        '.fract-search input[type="search"], .fract-search input'
    );

    if (buscador) buscador.value = "";

    limpiarFiltrosProductos();

    categoriaSeleccionada = Number(idCategoria);
    subcategoriaSeleccionada = Number(idSubcategoria);
    tipoEquipoSeleccionado = nombreEquipo;

    // Actualizar los productos seleccionados
    cargarProductos();

    // Cerrar el modal de categorías
    const modal = document.getElementById("modalCategoriasDetalle");

    if (modal) {
        modal.style.display = "none";
    }

    // Cerrar el panel lateral
    const panel = document.getElementById("panelCategoriasLateral");

    if (panel) {
        panel.classList.remove("abierto", "activo", "visible");
        panel.setAttribute("aria-hidden", "true");
        panel.setAttribute("inert", "");
    }


    // Restaurar el desplazamiento de la página
    document.body.classList.remove("categorias-abiertas");

    document.documentElement.style.overflow = "";
    document.body.style.overflow = "";
    document.body.style.position = "";
    document.body.style.width = "";
    document.body.style.height = "";

    actualizarBreadcrumb();

}


function obtenerProductosPorCategoria(productos) {
    if (!categoriaSeleccionada) {
        return productos;
    }

    // Obtener las subcategorías de la categoría seleccionada
    const categoria = (window.categoriasProductos || []).find(
        c => Number(c.idCategoria) === categoriaSeleccionada
    );

    if (!categoria) return [];

    const idsSubcategorias = (categoria.subcategorias || []).map(
        sub => Number(sub.idSubcategoria)
    );

    return productos.filter(item =>
        idsSubcategorias.includes(
            Number(item.idSubcategoria ?? item.IdSubcategoria)
        )
    );
}


/////////////FIN Cargar por categoría


/////////////RUTA DE NAVEGACIÓN
function actualizarBreadcrumb() {
    const breadcrumb = document.getElementById("breadcrumbCategorias");
    if (!breadcrumb) return;

    breadcrumb.style.display = "flex";
    breadcrumb.innerHTML = "";

    const agregarSeparador = () => {
        const separador = document.createElement("span");
        separador.className = "breadcrumb-separador";
        separador.textContent = "❯";
        separador.setAttribute("aria-hidden", "true");
        breadcrumb.appendChild(separador);
    };

    const agregarEnlace = (texto, accion) => {
        const enlace = document.createElement("a");

        enlace.href = "javascript:void(0)";
        enlace.textContent = texto;
        enlace.style.cursor = "pointer";

        enlace.addEventListener("click", function (event) {
            event.preventDefault();
            event.stopPropagation();

            accion();
        });

        breadcrumb.appendChild(enlace);
    };

    const agregarActual = (texto) => {
        const actual = document.createElement("span");
        actual.className = "breadcrumb-actual";
        actual.textContent = texto;
        actual.setAttribute("aria-current", "page");
        breadcrumb.appendChild(actual);
    };

    // INICIO

    // INICIO

    // INICIO
    agregarEnlace("Inicio", function () {

        limpiarFiltrosProductos();

        categoriaSeleccionada = null;
        subcategoriaSeleccionada = null;
        tipoEquipoSeleccionado = null;

        // Regresar la URL a la página principal.
        history.pushState(
            {
                categoria: null,
                subcategoria: null,
                tipoEquipo: null
            },
            "",
            "/"
        );

        cargarProductos();

        // Ocultar el breadcrumb al regresar al catálogo completo.
        const breadcrumb = document.getElementById("breadcrumbCategorias");

        if (breadcrumb) {
            breadcrumb.innerHTML = "";
            breadcrumb.style.display = "none";
        }
    });



    if (!categoriaSeleccionada) return;

    const categorias = window.categoriasProductos || [];

    const categoria = categorias.find(
        c => Number(c.idCategoria) === Number(categoriaSeleccionada)
    );

    if (!categoria) return;

    agregarSeparador();

    // CATEGORÍA
    const haySubcategoria = Boolean(subcategoriaSeleccionada);

    if (haySubcategoria) {
        agregarEnlace(categoria.nombre, function () {

            // Mantener la categoría actual.
            categoriaSeleccionada = Number(categoria.idCategoria);

            // Limpiar las selecciones inferiores.
            subcategoriaSeleccionada = null;
            tipoEquipoSeleccionado = null;

            // Limpiar los filtros adicionales.
            limpiarFiltrosProductos();

            // Cargar todos los productos de la categoría.
            cargarProductos();

            // Actualizar la URL.
            actualizarUrlCategorias();

            // Actualizar el breadcrumb.
            actualizarBreadcrumb();
        });
    } else {
        agregarActual(categoria.nombre);
        return;
    }

    const subcategorias = categoria.subcategorias || [];

    const subcategoria = subcategorias.find(
        s => Number(s.idSubcategoria) === Number(subcategoriaSeleccionada)
    );

    if (!subcategoria) return;

    agregarSeparador();

    // SUBCATEGORÍA
    if (tipoEquipoSeleccionado) {

        agregarEnlace(subcategoria.nombre, function () {

            seleccionarSubcategoria(
                subcategoria.idSubcategoria,
                categoria.idCategoria
            );

            // Actualizar la URL sin el tipo de equipo.
            actualizarUrlCategorias();

        });

        agregarSeparador();
        agregarActual(tipoEquipoSeleccionado);

    } else {
        agregarActual(subcategoria.nombre);
    }
}





function limpiarFiltrosProductos() {
    // Limpiar filtro de marca
    const filtroMarca = document.getElementById("filtroMarca");
    if (filtroMarca) {
        filtroMarca.value = "";
    }

    // Desmarcar todos los filtros de precio
    document.querySelectorAll('input[name="filtroPrecio"]')
        .forEach(input => {
            input.checked = false;
        });

    // Limpiar búsqueda de productos
    if (typeof terminoBusquedaProductos !== "undefined") {
        terminoBusquedaProductos = "";
    }

    // Limpiar los campos de búsqueda visibles
    document.querySelectorAll(
        'input[type="search"], #busquedaProductos, #buscarProductos, #buscadorProductos'
    ).forEach(input => {
        input.value = "";
    });
}



/////////////FIN



////////////Buscar por barra horizontal

let terminoBusquedaProductos = "";

function normalizarTextoBusqueda(texto) {
    return String(texto ?? "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .trim();
}

/* =========================================
   SINÓNIMOS CONTROLADOS
========================================= */

const sinonimosBusqueda = {
    celular: ["celular", "celulares", "telefono", "telefonos", "smartphone", "smartphones"],
    celulares: ["celular", "celulares", "telefono", "telefonos", "smartphone", "smartphones"],
    telefono: ["celular", "celulares", "telefono", "telefonos", "smartphone", "smartphones"],
    telefonos: ["celular", "celulares", "telefono", "telefonos", "smartphone", "smartphones"],

    laptop: ["laptop", "laptops", "portatil", "portatiles", "notebook", "notebooks"],
    laptops: ["laptop", "laptops", "portatil", "portatiles", "notebook", "notebooks"],
    notebook: ["laptop", "laptops", "portatil", "portatiles", "notebook", "notebooks"],

    computadora: ["computadora", "computadoras", "pc", "ordenador", "ordenadores"],
    computadoras: ["computadora", "computadoras", "pc", "ordenador", "ordenadores"]
};

/* =========================================
   TEXTO BUSCABLE DE CADA PRODUCTO
========================================= */

function obtenerTextoBuscableProducto(item) {
    const variantes = item.variantes || item.Variantes || [];

    const datosProducto = [
        item.marca,
        item.modelo,
        item.tipo_Equipo,
        item.tipoEquipo,
        item.Tipo_Equipo,
        item.tipo_equipo,
        item.nombre,
        item.nombreProducto,
        item.descripcion,
        item.categoria,
        item.nombreCategoria,
        item.subcategoria,
        item.nombreSubcategoria,
        ...variantes.flatMap(v => [
            v.descripcion,
            v.color,
            v.codigo_Producto,
            v.codigoProducto
        ])
    ];

    return normalizarTextoBusqueda(
        datosProducto.filter(v => v != null).join(" ")
    );
}

/* =========================================
   COINCIDENCIA CONTROLADA
========================================= */

// Permite coincidencias parciales dentro de palabras.
// Ejemplo: "samsu" encuentra "samsung".
// No permite errores de escritura arbitrarios.
function palabraCoincideBusqueda(palabra, texto) {
    if (!palabra || !texto) return false;

    const palabrasTexto = texto.split(/\s+/).filter(Boolean);

    return palabrasTexto.some(p =>
        p.includes(palabra)
    );
}

// Busca cada palabra de la consulta en los datos del producto.
// Los sinónimos solo se aplican a las palabras configuradas.
function coincideTextoProducto(consulta, textoProducto) {
    const palabras = normalizarTextoBusqueda(consulta)
        .split(/\s+/)
        .filter(Boolean);

    if (!palabras.length) return true;

    return palabras.every(palabra => {
        const opciones = sinonimosBusqueda[palabra] || [palabra];

        return opciones.some(opcion =>
            palabraCoincideBusqueda(opcion, textoProducto)
        );
    });
}

/* =========================================
   BÚSQUEDA POR CATEGORÍAS
========================================= */

function obtenerIdsSubcategoriasPorBusqueda(consulta) {
    const categorias = window.categoriasProductos || [];
    const textoConsulta = normalizarTextoBusqueda(consulta);
    const idsSubcategorias = new Set();

    if (!textoConsulta) return idsSubcategorias;

    categorias.forEach(categoria => {
        const nombreCategoria =
            normalizarTextoBusqueda(categoria.nombre);

        const subcategorias = categoria.subcategorias || [];

        // Si coincide el nombre completo de una categoría,
        // se incluyen sus subcategorías.
        if (nombreCategoria.includes(textoConsulta)) {
            subcategorias.forEach(sub => {
                idsSubcategorias.add(Number(sub.idSubcategoria));
            });

            return;
        }

        // Si coincide una subcategoría, solo se incluye esa.
        subcategorias.forEach(sub => {
            const nombreSubcategoria =
                normalizarTextoBusqueda(sub.nombre);

            if (
                nombreSubcategoria &&
                (
                    textoConsulta === nombreSubcategoria ||
                    nombreSubcategoria.includes(textoConsulta)
                )
            ) {
                idsSubcategorias.add(Number(sub.idSubcategoria));
            }
        });
    });

    return idsSubcategorias;
}

/* =========================================
   FILTRAR PRODUCTOS
========================================= */

function filtrarProductosPorBusqueda(productos, consulta) {
    const textoConsulta = normalizarTextoBusqueda(consulta);

    if (!textoConsulta) return productos;

    const idsSubcategorias =
        obtenerIdsSubcategoriasPorBusqueda(textoConsulta);

    return productos.filter(item => {
        const textoProducto = obtenerTextoBuscableProducto(item);

        const idSubcategoria = Number(
            item.idSubcategoria ?? item.IdSubcategoria
        );

        const coincideTexto = coincideTextoProducto(
            textoConsulta,
            textoProducto
        );

        const coincideCategoria =
            idsSubcategorias.has(idSubcategoria);

        return coincideTexto || coincideCategoria;
    });
}

/* =========================================
   EVENTO DE LA BARRA DE BÚSQUEDA
========================================= */

async function buscarProductosHeader(event) {
    if (event) event.preventDefault();

    const formulario = event?.currentTarget ||
        document.querySelector(".fract-search");

    const entrada = formulario?.querySelector(
        'input[type="search"], input[name="q"], input[name="busqueda"], input'
    );

    if (!entrada) {
        console.error(
            "No se encontró el campo de búsqueda dentro de .fract-search"
        );
        return;
    }

    terminoBusquedaProductos = entrada.value.trim();




    // Cerrar el modal de categorías.
    const modal = document.getElementById("modalCategoriasDetalle");

    if (modal) {
        modal.classList.remove("activo", "abierto", "visible");
        modal.style.display = "none";
        modal.setAttribute("aria-hidden", "true");
    }

    // Cerrar el panel lateral.
    const panel = document.getElementById("panelCategoriasLateral");

    if (panel) {
        panel.classList.remove("activo", "abierto", "visible");
    }

    // Quitar el estado que mantiene abiertas las categorías.
    document.body.classList.remove("categorias-abiertas");

    // Liberar el bloqueo del desplazamiento.
    document.body.style.position = "";
    document.body.style.top = "";
    document.body.style.left = "";
    document.body.style.right = "";
    document.body.style.width = "";
    document.body.style.overflow = "";

    document.documentElement.style.overflow = "";


    // La búsqueda abarca todas las categorías.
    categoriaSeleccionada = null;
    subcategoriaSeleccionada = null;
    tipoEquipoSeleccionado = null;

    if (typeof actualizarBreadcrumb === "function") {
        actualizarBreadcrumb();
    }

    await cargarProductos();
}


// ============================================
// ELIMINAR UNA VARIANTE
// ============================================

async function eliminarVariante(id) {

    if (!id) {
        alert("No se identificó la variante.");
        return;
    }

    if (!confirm(
        "¿Estás seguro de eliminar esta variante y sus imágenes?"
    )) {
        return;
    }

    try {

        const response = await fetch(
            `/Catalogo/EliminarVariante?id=${encodeURIComponent(id)}`,
            {
                method: "DELETE"
            }
        );

        const resultado = await response.json().catch(() => ({}));

        if (!response.ok) {
            throw new Error(
                resultado.message || "No se pudo eliminar la variante."
            );
        }

        $('#modalEditar').modal('hide');

        mostrarToast(
            resultado.advertencia ||
            "Variante eliminada correctamente."
        );

        await cargarProductos();

    } catch (error) {

        console.error("Error eliminarVariante:", error);

        alert(error.message);
    }
}


// ============================================
// ELIMINAR PRODUCTO COMPLETO
// ============================================

async function eliminarProductoCompleto(id) {

    if (!id) {
        alert("No se identificó el producto.");
        return;
    }

    if (!confirm(
        "¿Estás seguro de eliminar este producto y TODAS sus variantes? Esta acción también eliminará sus imágenes."
    )) {
        return;
    }

    try {

        const response = await fetch(
            `/Catalogo/EliminarProductoCompleto?id=${encodeURIComponent(id)}`,
            {
                method: "DELETE"
            }
        );

        const resultado = await response.json().catch(() => ({}));

        if (!response.ok) {
            throw new Error(
                resultado.message || "No se pudo eliminar el producto."
            );
        }

        mostrarToast(
            resultado.advertencia ||
            "Producto y variantes eliminados correctamente."
        );

        await cargarProductos();

    } catch (error) {

        console.error("Error eliminarProductoCompleto:", error);

        alert(error.message);
    }
}


// ============================================
// ELIMINAR UNA SOLA VARIANTE
// ============================================

async function eliminarVariante(id) {

    if (!id) {
        alert("No se identificó la variante.");
        return;
    }

    if (!confirm(
        "¿Estás seguro de eliminar esta variante y sus imágenes? Las demás variantes se conservarán."
    )) {
        return;
    }

    try {

        const response = await fetch(
            `/Catalogo/EliminarVariante?id=${encodeURIComponent(id)}`,
            {
                method: "DELETE"
            }
        );

        const resultado = await response.json().catch(() => ({}));

        if (!response.ok) {
            throw new Error(
                resultado.message || "No se pudo eliminar la variante."
            );
        }

        $('#modalEditar').modal('hide');

        mostrarToast(
            resultado.advertencia ||
            "Variante eliminada correctamente."
        );

        await cargarProductos();

    } catch (error) {

        console.error("Error eliminarVariante:", error);

        alert(error.message);
    }
}


////////////FIN


async function cargarConfiguracionPrecios() {
    try {
        const response = await fetch("/Catalogo/ObtenerConfiguracionPrecios");

        if (!response.ok) {
            throw new Error("No se pudo obtener la configuración de precios.");
        }

        const data = await response.json();

        mostrarPreciosGeneral =
            data.mostrarPrecios ?? data.MostrarPrecios ?? true;

        const switchGeneral = document.getElementById("switchPreciosGeneral");

        if (switchGeneral) {
            switchGeneral.checked = mostrarPreciosGeneral;
        }

    } catch (error) {
        console.error("Error obteniendo configuración de precios:", error);
    }
}



// ============================================================
// CAMBIAR VISIBILIDAD GENERAL DE PRECIOS
// ============================================================

async function alternarVisibilidadPreciosGeneral(switchControl) {

    const estadoAnterior = !switchControl.checked;
    const mostrar = switchControl.checked;

    switchControl.disabled = true;

    try {

        const response = await fetch(
            "/Catalogo/ActualizarConfiguracionPrecios",
            {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    mostrarPrecios: mostrar
                })
            }
        );

        if (!response.ok) {
            const error = await response.text();
            throw new Error(error || "No se pudo actualizar la configuración general.");
        }

        // Actualizar la variable global
        mostrarPreciosGeneral = mostrar;

 

    } catch (error) {

        console.error("Error actualizando precios generales:", error);

        // Regresar el switch a su estado anterior
        switchControl.checked = estadoAnterior;

        alert("No se pudo guardar la configuración general de precios.");

    } finally {

        switchControl.disabled = false;

    }
}


// ============================================================
// CAMBIAR VISIBILIDAD DE PRECIOS DE UN PRODUCTO
// ============================================================

async function alternarVisibilidadPrecioProducto(id, switchControl) {

    const estadoAnterior = !switchControl.checked;
    const mostrar = switchControl.checked;

    switchControl.disabled = true;

    try {

        const response = await fetch(
            `/Catalogo/Editar?id=${encodeURIComponent(id)}`,
            {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    mostrarPrecio: mostrar
                })
            }
        );

        if (!response.ok) {
            const error = await response.text();
            throw new Error(error || "No se pudo actualizar la visibilidad del producto.");
        }


    } catch (error) {

        console.error("Error actualizando visibilidad del producto:", error);

        // Regresar el switch a su estado anterior
        switchControl.checked = estadoAnterior;

        alert("No se pudo guardar la visibilidad de precios del producto.");

    } finally {

        switchControl.disabled = false;

    }
}



