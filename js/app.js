// ============================================
// Configuración de ThingSpeak
// ============================================
const CHANNEL_ID = '3177795';  // ← Tu Channel ID
const READ_API_KEY = '';       // ← Déjalo vacío
const API_URL = `https://api.thingspeak.com/channels/${CHANNEL_ID}/feeds.json`
const UPDATE_INTERVAL = 10000; // 20 segundos

// ============================================
// Variables globales
// ============================================
let pirChart, distChart, mlChart;
let updateTimer;

// ============================================
// Inicializar aplicación
// ============================================
document.addEventListener('DOMContentLoaded', () => {
	initCharts();
	fetchData();
	startAutoUpdate();

	// Botón de actualizar
	document.getElementById('btnRefresh').addEventListener('click', () => {
		fetchData();
	});
});

// ============================================
// Crear gráficas con Chart.js
// ============================================
function initCharts() {
	const commonOptions = {
		responsive: true,
		maintainAspectRatio: false,
		plugins: {
			legend: {
				display: false
			}
		},
		scales: {
			x: {
				display: true,
				grid: {
					display: false
				}
			},
			y: {
				beginAtZero: true,
				grid: {
					color: 'rgba(0, 0, 0, 0.05)'
				}
			}
		}
	};

	// Gráfica PIR
	const pirCtx = document.getElementById('pirChart').getContext('2d');
	pirChart = new Chart(pirCtx, {
		type: 'line',
		data: {
			labels: [],
			datasets: [{
				label: 'Movimiento',
				data: [],
				borderColor: '#667eea',
				backgroundColor: 'rgba(102, 126, 234, 0.1)',
				borderWidth: 3,
				fill: true,
				tension: 0.4,
				pointRadius: 4,
				pointBackgroundColor: '#667eea'
			}]
		},
		options: {
			...commonOptions,
			scales: {
				...commonOptions.scales,
				y: {
					...commonOptions.scales.y,
					max: 1.2,
					ticks: {
						stepSize: 1,
						callback: function (value) {
							return value === 0 ? 'Sin Mov.' : value === 1 ? 'Movimiento' : '';
						}
					}
				}
			}
		}
	});

	// Gráfica Distancia
	const distCtx = document.getElementById('distChart').getContext('2d');
	distChart = new Chart(distCtx, {
		type: 'line',
		data: {
			labels: [],
			datasets: [{
				label: 'Distancia (cm)',
				data: [],
				borderColor: '#f5576c',
				backgroundColor: 'rgba(245, 87, 108, 0.1)',
				borderWidth: 3,
				fill: true,
				tension: 0.4,
				pointRadius: 4,
				pointBackgroundColor: '#f5576c'
			}]
		},
		options: {
			...commonOptions,
			scales: {
				...commonOptions.scales,
				y: {
					...commonOptions.scales.y,
					ticks: {
						callback: function (value) {
							return value + ' cm';
						}
					}
				}
			}
		}
	});

	// Gráfica ML
	const mlCtx = document.getElementById('mlChart').getContext('2d');
	mlChart = new Chart(mlCtx, {
		type: 'line',
		data: {
			labels: [],
			datasets: [{
				label: 'Estado',
				data: [],
				borderColor: '#00f2fe',
				backgroundColor: 'rgba(0, 242, 254, 0.1)',
				borderWidth: 3,
				fill: true,
				tension: 0.4,
				pointRadius: 4,
				pointBackgroundColor: '#00f2fe'
			}]
		},
		options: {
			...commonOptions,
			scales: {
				...commonOptions.scales,
				y: {
					...commonOptions.scales.y,
					max: 1.2,
					ticks: {
						stepSize: 1,
						callback: function (value) {
							return value === 0 ? 'Libre' : value === 1 ? 'Ocupado' : '';
						}
					}
				}
			}
		}
	});
}

// ============================================
// Obtener datos de ThingSpeak
// ============================================
async function fetchData() {
	try {
		updateStatus('Actualizando...', 'loading');

		// Obtener últimos 60 datos
		const response = await fetch(`${API_URL}?results=60`);

		if (!response.ok) {
			throw new Error('Error al obtener datos');
		}

		const data = await response.json();

		if (data.feeds && data.feeds.length > 0) {
			updateCharts(data.feeds);
			updateCurrentValues(data.feeds[data.feeds.length - 1]);
			updateStatus('Conectado', 'success');
		} else {
			updateStatus('Sin datos', 'warning');
		}

	} catch (error) {
		console.error('Error:', error);
		updateStatus('Error de conexión', 'error');
	}
}

// ============================================
// Actualizar gráficas
// ============================================
function updateCharts(feeds) {
	const labels = [];
	const pirData = [];
	const distData = [];
	const mlData = [];

	feeds.forEach(feed => {
		const date = new Date(feed.created_at);
		labels.push(date.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' }));

		pirData.push(parseFloat(feed.field1) || 0);
		distData.push(parseFloat(feed.field2) || 0);
		mlData.push(parseFloat(feed.field3) || 0);
	});

	// Actualizar gráfica PIR
	pirChart.data.labels = labels;
	pirChart.data.datasets[0].data = pirData;
	pirChart.update();

	// Actualizar gráfica Distancia
	distChart.data.labels = labels;
	distChart.data.datasets[0].data = distData;
	distChart.update();

	// Actualizar gráfica ML
	mlChart.data.labels = labels;
	mlChart.data.datasets[0].data = mlData;
	mlChart.update();
}

// ============================================
// Actualizar valores actuales
// ============================================
function updateCurrentValues(latestFeed) {
	// PIR
	const pir = parseInt(latestFeed.field1);
	document.getElementById('pirValue').textContent = pir === 1 ? '👤' : '✓';
	document.getElementById('pirStatus').textContent = pir === 1 ? 'Movimiento detectado' : 'Sin movimiento';

	// Distancia
	const dist = parseFloat(latestFeed.field2);
	document.getElementById('distValue').textContent = dist ? dist.toFixed(0) : '--';

	// ML Estado
	const ml = parseInt(latestFeed.field3);
	const mlIcon = document.getElementById('mlIcon');
	const mlValue = document.getElementById('mlValue');
	const mlStatus = document.getElementById('mlStatus');

	if (ml === 1) {
		mlIcon.textContent = '🔴';
		mlIcon.className = 'card-icon occupied';
		mlValue.textContent = 'OCUPADO';
		mlStatus.textContent = 'Espacio en uso';
		mlValue.style.color = '#f44336';
	} else if (ml === 0) {
		mlIcon.textContent = '🟢';
		mlIcon.className = 'card-icon free';
		mlValue.textContent = 'LIBRE';
		mlStatus.textContent = 'Espacio disponible';
		mlValue.style.color = '#4CAF50';
	} else {
		mlIcon.textContent = '⚪';
		mlIcon.className = 'card-icon loading';
		mlValue.textContent = '--';
		mlStatus.textContent = 'Analizando...';
		mlValue.style.color = '#9E9E9E';
	}

	// Última actualización
	const date = new Date(latestFeed.created_at);
	document.getElementById('lastUpdate').textContent =
		`Última actualización: ${date.toLocaleTimeString('es-MX')}`;
}

// ============================================
// Actualizar estado de conexión
// ============================================
function updateStatus(text, type) {
	const statusText = document.getElementById('statusText');
	const statusDot = document.querySelector('.status-dot');

	statusText.textContent = text;

	switch (type) {
		case 'success':
			statusDot.style.background = '#4CAF50';
			break;
		case 'loading':
			statusDot.style.background = '#ff9800';
			break;
		case 'error':
			statusDot.style.background = '#f44336';
			break;
		case 'warning':
			statusDot.style.background = '#ff9800';
			break;
	}
}

// ============================================
// Auto-actualización
// ============================================
function startAutoUpdate() {
	updateTimer = setInterval(() => {
		fetchData();
	}, UPDATE_INTERVAL);
}

function stopAutoUpdate() {
	if (updateTimer) {
		clearInterval(updateTimer);
	}
}

// ============================================
// Alternar modo de gráficas
// ============================================
function toggleChartMode() {
	const chartsSection = document.querySelector('.charts-section');
	const iframeSection = document.getElementById('iframeSection');
	const btn = document.querySelector('.btn-toggle');

	if (iframeSection.style.display === 'none') {
		chartsSection.style.display = 'none';
		iframeSection.style.display = 'block';
		btn.textContent = 'Cambiar a gráficas personalizadas';
	} else {
		chartsSection.style.display = 'block';
		iframeSection.style.display = 'none';
		btn.textContent = 'Cambiar a gráficas embebidas';
	}
}

// ============================================
// Limpiar al salir
// ============================================
window.addEventListener('beforeunload', () => {
	stopAutoUpdate();
});
