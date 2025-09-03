// --- Multi-device tracking ---

const addDeviceBtn = document.getElementById('add-device-btn');
const deviceDialog = document.getElementById('device-dialog');
const deviceNameInput = document.getElementById('device-name');
const deviceSubmitBtn = document.getElementById('device-submit-btn');
const deviceCancelBtn = document.getElementById('device-cancel-btn');
let deviceMarkers = [];

addDeviceBtn.addEventListener('click', function() {
	deviceDialog.style.display = 'flex';
	deviceNameInput.value = '';
});

deviceCancelBtn.addEventListener('click', function() {
	deviceDialog.style.display = 'none';
});

deviceSubmitBtn.addEventListener('click', function() {
	const name = deviceNameInput.value.trim() || ('Device ' + (deviceMarkers.length + 1));
	const shareLocation = document.querySelector('input[name="share-location"]:checked').value;
	deviceDialog.style.display = 'none';
	if (shareLocation === 'on') {
		if (!navigator.geolocation) {
			info.textContent = 'Geolocation is not supported by your browser.';
			return;
		}
		info.textContent = 'Requesting location for ' + name + '...';
		// Try to get current position, fallback to last known if low bandwidth
		navigator.geolocation.getCurrentPosition(function(pos) {
			const lat = pos.coords.latitude;
			const lng = pos.coords.longitude;
			const accuracy = pos.coords.accuracy;
			const marker = L.marker([lat, lng], {title: name, icon: L.icon({iconUrl: 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-icon.png', iconAnchor: [12, 41]})}).addTo(map);
			marker.bindPopup(name + `<br>Lat: ${lat.toFixed(5)}<br>Lng: ${lng.toFixed(5)}<br>Accuracy: ${Math.round(accuracy)}m`).openPopup();
			deviceMarkers.push(marker);
			info.textContent = name + ' added!';
		}, function(err) {
			// Fallback: try last known position
			if (err.code === err.TIMEOUT || err.code === err.POSITION_UNAVAILABLE) {
				navigator.geolocation.getCurrentPosition(function(pos) {
					const lat = pos.coords.latitude;
					const lng = pos.coords.longitude;
					const accuracy = pos.coords.accuracy;
					const marker = L.marker([lat, lng], {title: name, icon: L.icon({iconUrl: 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-icon.png', iconAnchor: [12, 41]})}).addTo(map);
					marker.bindPopup(name + `<br>Lat: ${lat.toFixed(5)}<br>Lng: ${lng.toFixed(5)}<br>Accuracy: ${Math.round(accuracy)}m`).openPopup();
					deviceMarkers.push(marker);
					info.textContent = name + ' added (last known location)!';
				}, function() {
					info.textContent = 'Unable to get location for ' + name;
				}, {maximumAge: 60000});
			} else {
				info.textContent = 'Device location error: ' + err.message;
			}
		}, {
			enableHighAccuracy: true,
			timeout: 15000,
			maximumAge: 0
		});
	} else {
		info.textContent = name + ' added (location sharing off).';
	}
});
// --- Route Search Feature ---
const fromInput = document.getElementById('from-input');
const toInput = document.getElementById('to-input');
const routeBtn = document.getElementById('route-btn');
const routeInfo = document.getElementById('route-info');
const distanceSpan = document.getElementById('distance');
const durationSpan = document.getElementById('duration');
let routeLine = null;
let fromMarker = null;
let toMarker = null;

function geocodeLocation(query) {
	return fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}`)
		.then(res => res.json())
		.then(data => {
			if (data && data.length > 0) {
				return [parseFloat(data[0].lat), parseFloat(data[0].lon)];
			} else {
				throw new Error('Location not found: ' + query);
			}
		});
}

routeBtn.addEventListener('click', function() {
	const fromQuery = fromInput.value.trim();
	const toQuery = toInput.value.trim();
	if (!fromQuery || !toQuery) {
		info.textContent = 'Please enter both FROM and TO locations.';
		return;
	}
	info.textContent = 'Finding route...';
	Promise.all([
		geocodeLocation(fromQuery),
		geocodeLocation(toQuery)
	]).then(([fromCoords, toCoords]) => {
		// Remove old markers/route
		if (routeLine) { map.removeLayer(routeLine); routeLine = null; }
		if (fromMarker) { map.removeLayer(fromMarker); fromMarker = null; }
		if (toMarker) { map.removeLayer(toMarker); toMarker = null; }

		fromMarker = L.marker(fromCoords, {title: 'From'}).addTo(map);
		toMarker = L.marker(toCoords, {title: 'To'}).addTo(map);

		// Request route from OSRM
		const url = `https://router.project-osrm.org/route/v1/driving/${fromCoords[1]},${fromCoords[0]};${toCoords[1]},${toCoords[0]}?overview=full&geometries=geojson`;
		fetch(url)
			.then(res => res.json())
			.then(data => {
				if (data.routes && data.routes.length > 0) {
					const route = data.routes[0];
					const coords = route.geometry.coordinates.map(c => [c[1], c[0]]);
					routeLine = L.polyline(coords, {color: 'blue', weight: 5, opacity: 0.8}).addTo(map);
					map.fitBounds(routeLine.getBounds(), {padding: [40, 40]});
					// Show distance and duration
					const distKm = (route.distance / 1000).toFixed(2);
					const durationMin = Math.round(route.duration / 60);
					distanceSpan.textContent = `Distance: ${distKm} km`;
					durationSpan.textContent = `Time: ${durationMin} min`;
					routeInfo.style.display = 'flex';
					info.textContent = 'Route found!';
				} else {
					info.textContent = 'No route found.';
					routeInfo.style.display = 'none';
				}
			})
			.catch(() => {
				info.textContent = 'Error fetching route.';
				routeInfo.style.display = 'none';
			});
	}).catch(err => {
		info.textContent = err.message;
		routeInfo.style.display = 'none';
	});
});

		// Initialize map
		var map = L.map('map').setView([20.5937, 78.9629], 5); // Centered on India

		// Add OpenStreetMap tiles
		L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
			maxZoom: 19,
			attribution: '© OpenStreetMap contributors'
		}).addTo(map);

		// Marker for user location
		var marker = null;
		var accuracyCircle = null;

		// Info box
		var info = document.getElementById('info');

		// Function to update marker and map
		function updatePosition(lat, lng, accuracy) {
			if (marker) {
				marker.setLatLng([lat, lng]);
			} else {
				marker = L.marker([lat, lng], {title: 'Your Location'}).addTo(map);
			}
			if (accuracyCircle) {
				accuracyCircle.setLatLng([lat, lng]);
				accuracyCircle.setRadius(accuracy);
			} else {
				accuracyCircle = L.circle([lat, lng], {radius: accuracy, color: '#136aec', fillColor: '#136aec', fillOpacity: 0.15}).addTo(map);
			}
			map.setView([lat, lng], 16);
			info.textContent = `Lat: ${lat.toFixed(5)}, Lng: ${lng.toFixed(5)}, Accuracy: ${Math.round(accuracy)}m`;
		}


		// Improved Geolocation tracking
		function handlePosition(pos) {
			var lat = pos.coords.latitude;
			var lng = pos.coords.longitude;
			var accuracy = pos.coords.accuracy;
			updatePosition(lat, lng, accuracy);
		}

		function handleError(err) {
			let message = '';
			switch (err.code) {
				case err.PERMISSION_DENIED:
					message = 'Location permission denied. Please allow location access.';
					break;
				case err.POSITION_UNAVAILABLE:
					message = 'Location information is unavailable.';
					break;
				case err.TIMEOUT:
					message = 'Location request timed out. Try again.';
					break;
				default:
					message = 'An unknown error occurred.';
			}
			info.textContent = 'Geolocation error: ' + message;
		}

		if (navigator.geolocation) {
			// Try to get current position first for faster initial fix
			navigator.geolocation.getCurrentPosition(handlePosition, handleError, {
				enableHighAccuracy: true,
				timeout: 15000,
				maximumAge: 0
			});
			// Then watch for updates
			navigator.geolocation.watchPosition(handlePosition, handleError, {
				enableHighAccuracy: true,
				timeout: 15000,
				maximumAge: 0
			});
		} else {
			info.textContent = 'Geolocation is not supported by your browser.';
		}


		// Add map controls (zoom, layers, etc. are built-in)
		// Add a sample marker (like Google Maps)
		var sampleMarker = L.marker([20.5937, 78.9629]).addTo(map);
		sampleMarker.bindPopup('Sample Marker (India)').openPopup();

		// --- Search and Fix Location Features ---
		let searchMarker = null;
		const searchBtn = document.getElementById('search-btn');
		const locationInput = document.getElementById('location-input');
		const fixLocationBtn = document.getElementById('fix-location-btn');

		// Search location and mark it
		searchBtn.addEventListener('click', function() {
			const query = locationInput.value.trim();
			if (!query) {
				info.textContent = 'Please enter a location to search.';
				return;
			}
			info.textContent = 'Searching for "' + query + '"...';
			fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}`)
				.then(res => res.json())
				.then(data => {
					if (data && data.length > 0) {
						const lat = parseFloat(data[0].lat);
						const lon = parseFloat(data[0].lon);
						if (searchMarker) {
							searchMarker.setLatLng([lat, lon]);
						} else {
							searchMarker = L.marker([lat, lon], {title: query, icon: L.icon({iconUrl: 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-icon.png', iconAnchor: [12, 41]})}).addTo(map);
						}
						searchMarker.bindPopup('Searched Location: ' + query).openPopup();
						map.setView([lat, lon], 16);
						info.textContent = `Found: ${query} (Lat: ${lat.toFixed(5)}, Lng: ${lon.toFixed(5)})`;
					} else {
						info.textContent = 'Location not found.';
					}
				})
				.catch(() => {
					info.textContent = 'Error searching for location.';
				});
		});

		// Fix to user's current location
		fixLocationBtn.addEventListener('click', function() {
			if (marker) {
				map.setView(marker.getLatLng(), 16);
				marker.openPopup && marker.openPopup();
				info.textContent = 'Centered on your current location.';
			} else {
				info.textContent = 'Current location not available yet.';
			}
		});
	