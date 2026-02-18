// script.js – Usa /western_chart_data + dibujo con @astrodraw/astrochart

// ¡¡ CAMBIA ESTOS VALORES POR LOS TUYOS !!
const USER_ID = 'TU_USER_ID_AQUI';   // Número de tu cuenta en astrologyapi.com
const API_KEY  = 'TU_API_KEY_AQUI';  // Clave secreta (no la subas a GitHub público)

const AUTH = btoa(`${USER_ID}:${API_KEY}`);

const form = document.getElementById('natalForm');
const paper = document.getElementById('paper');
const infoDiv = document.getElementById('info');

form.addEventListener('submit', async (e) => {
    e.preventDefault();

    paper.innerHTML = '';
    infoDiv.innerHTML = '<p class="loading">Consultando posiciones y dibujando carta...</p>';

    const birthDate = document.getElementById('birthDate').value;
    const hh = parseInt(document.getElementById('hh').value, 10);
    const mm = parseInt(document.getElementById('mm').value, 10);
    const ss = parseInt(document.getElementById('ss').value || 0, 10);
    const place = document.getElementById('place').value.trim();

    if (!birthDate || isNaN(hh) || isNaN(mm)) {
        infoDiv.innerHTML = '<p class="error">Completa fecha, hora y lugar.</p>';
        return;
    }

    const [year, month, day] = birthDate.split('-').map(Number);

    // 1. Geocodificación Nominatim
    let lat = 0, lon = 0, tzone = 0;
    try {
        const geoRes = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(place)}&format=json&limit=1`);
        const geoData = await geoRes.json();
        if (!geoData?.length) throw new Error('Lugar no encontrado');

        lat = parseFloat(geoData[0].lat);
        lon = parseFloat(geoData[0].lon);

        const tzRes = await fetch(`https://timeapi.io/api/TimeZone/coordinate?latitude=${lat}&longitude=${lon}`);
        const tzData = await tzRes.json();
        tzone = tzData?.rawOffset / 3600 || 0;
    } catch (err) {
        infoDiv.innerHTML = `<p class="error">Error geocodificando: ${err.message}</p>`;
        return;
    }

    // 2. Payload para /western_chart_data
    const payload = {
        day, month, year,
        hour: hh, min: mm,
        lat, lon, tzone,
        house_type: 'placidus'  // Casas Placidus
    };

    try {
        const response = await fetch('https://json.astrologyapi.com/v1/western_chart_data', {
            method: 'POST',
            headers: {
                'Authorization': `Basic ${AUTH}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        });

        if (!response.ok) throw new Error(`API error: ${response.status}`);

        const data = await response.json();
        console.log('Respuesta API:', data); // ← Abre F12 → Console para ver detalles

        if (!data.sun || !data.house) {
            throw new Error('Datos incompletos de la API (revisa plan o credenciales)');
        }

        // 3. Mapear a formato AstroChart (@astrodraw/astrochart)
        const planets = {};
        const planetKeys = {
            sun: 'Sun', moon: 'Moon', mercury: 'Mercury', venus: 'Venus',
            mars: 'Mars', jupiter: 'Jupiter', saturn: 'Saturn',
            uranus: 'Uranus', neptune: 'Neptune', pluto: 'Pluto'
        };

        Object.keys(planetKeys).forEach(k => {
            if (data[k]) {
                planets[planetKeys[k]] = data[k].norm; // grados 0-360
            }
        });

        // Cusps: array de 12 (inicio de cada casa en grados)
        const cusps = [];
        if (data.house) {
            for (let i = 1; i <= 12; i++) {
                const house = data.house[`house${i}`] || {};
                cusps.push(house.start_degree || (i-1)*30); // fallback casas iguales
            }
        } else {
            cusps = [0,30,60,90,120,150,180,210,240,270,300,330];
        }

        // 4. Dibujar con AstroChart
        if (!window.AstroChart) {
            throw new Error('AstroChart no cargó correctamente (revisa CDN o conexión)');
        }

        const chart = new AstroChart.Radix({
            container: paper,
            width: 640,
            height: 640,
            planets: planets,
            cusps: cusps,
            // Opciones extra (colores, etc.)
            options: {
                // Puedes personalizar aquí si la lib lo permite (colores signos/aspectos)
            }
        });

        chart.draw();

        infoDiv.innerHTML = `<p class="success">Carta natal generada para ${place}</p>
            <small>Placidus Tropical – vía AstrologyAPI + AstroChart</small>`;
    } catch (err) {
        infoDiv.innerHTML = `<p class="error">Error: ${err.message}</p>`;
        console.error('Detalles:', err);
    }
});