
<script setup>
import { ref, computed, onMounted, onUnmounted } from "vue";

const API = "https://cloudops-sentinel-blev.onrender.com";

// Dashboard data
const cpuUsage = ref(0);
const memoryUsage = ref(0);
const serverStatus = ref("Checking...");
const services = ref([]);
const alerts = ref([]);
const cpuAlertActive = ref(false);
const memoryAlertActive = ref(false);

function addAlert(message) {
  alerts.value.unshift({
    id: Date.now() + Math.random(),
    message,
    time: new Date().toLocaleTimeString(),
  });

  // Keep only the latest 5 alerts
  alerts.value = alerts.value.slice(0, 5);
}

function checkMetricAlerts() {
  // CPU alert
  if (cpuUsage.value >= 80 && !cpuAlertActive.value) {
    cpuAlertActive.value = true;
    addAlert(`Warning: CPU usage is high at ${cpuUsage.value}%`);
  } else if (cpuUsage.value < 80 && cpuAlertActive.value) {
    cpuAlertActive.value = false;
    addAlert(`Recovery: CPU usage is normal at ${cpuUsage.value}%`);
  }

  // Memory alert
  if (memoryUsage.value >= 80 && !memoryAlertActive.value) {
    memoryAlertActive.value = true;
    addAlert(`Warning: Memory usage is high at ${memoryUsage.value}%`);
  } else if (memoryUsage.value < 80 && memoryAlertActive.value) {
    memoryAlertActive.value = false;
    addAlert(`Recovery: Memory usage is normal at ${memoryUsage.value}%`);
  }
}

// Chart history
const cpuHistory = ref([]);
const memoryHistory = ref([]);

let refreshTimer = null;

// Running services
const runningCount = computed(() => {
  return services.value.filter((service) => service.running).length;
});

// Overall server status
const overallStatus = computed(() => {
  if (serverStatus.value === "Down") {
    return "Down";
  }

  if (cpuUsage.value >= 80 || memoryUsage.value >= 80) {
    return "Warning";
  }

  return serverStatus.value;
});

// Add chart readings
function updateMetricHistory() {
  cpuHistory.value.push(Number(cpuUsage.value));
  memoryHistory.value.push(Number(memoryUsage.value));

  if (cpuHistory.value.length > 20) {
    cpuHistory.value.shift();
  }

  if (memoryHistory.value.length > 20) {
    memoryHistory.value.shift();
  }
}

// Generate SVG chart points
function createChartPoints(values) {
  if (values.length < 2) {
    return "";
  }

  return values
    .map((value, index) => {
      const x = (index / (values.length - 1)) * 500;
      const y = 150 - (Math.max(0, Math.min(100, value)) / 100) * 130;

      return `${x},${y}`;
    })
    .join(" ");
}

// Fetch CPU and memory metrics
async function fetchMetrics() {
  try {
    const response = await fetch(`${API}/api/metrics`);

    if (!response.ok) {
      throw new Error("Metrics request failed");
    }

    const data = await response.json();

    cpuUsage.value = Number(data.cpuUsage ?? 0);
    memoryUsage.value = Number(data.memoryUsage ?? 0);

    serverStatus.value = data.serverStatus ?? "Healthy";

    updateMetricHistory();
  } catch (error) {
    console.error("Metrics error:", error);
    serverStatus.value = "Down";

    alerts.value.unshift({
      id: Date.now(),
      message: "Unable to connect to the backend metrics API",
      time: new Date().toLocaleTimeString(),
    });

    alerts.value = alerts.value.slice(0, 5);
  }
}

// Fetch service information
async function fetchServices() {
  try {
    const response = await fetch(`${API}/api/services`);

    if (!response.ok) {
      throw new Error("Services request failed");
    }

    const data = await response.json();

    services.value = data.map((service) => ({
      ...service,
      running:
        service.running ??
        (String(service.status).toLowerCase() === "healthy"),
    }));
  } catch (error) {
    console.error("Services error:", error);
  }
}

// Refresh dashboard
async function refreshDashboard() {
  await Promise.all([fetchMetrics(), fetchServices()]);
}

// Start or stop a service

async function toggleService(service) {
  const previousState = service.running;
  const newState = !previousState;

  service.running = newState;

  try {
    const response = await fetch(`${API}/api/services/${service.id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        running: newState,
      }),
    });

    if (!response.ok) {
      throw new Error("Service update failed");
    }

    if (newState) {
      addAlert(`Recovery: ${service.name} is running again`);
    } else {
      addAlert(`Warning: ${service.name} is down`);
    }

  } catch (error) {
    console.error("Service update error:", error);

    service.running = previousState;

    alert("Unable to update service. Please check the backend.");
  }
}


onMounted(() => {
  refreshDashboard();

  refreshTimer = setInterval(refreshDashboard, 5000);
});

onUnmounted(() => {
  if (refreshTimer) {
    clearInterval(refreshTimer);
  }
});
</script>

<template>
  <div class="dashboard">
    <!-- Header -->
    <header class="dashboard-header">
      <div>
        <h1>CloudOps-Sentinel</h1>
        <p>Cloud Infrastructure Monitoring Dashboard</p>
      </div>

      <button class="refresh-button" @click="refreshDashboard">
        Refresh Dashboard
      </button>
    </header>

    <!-- Metric Cards -->
    <div class="metrics-grid">
      <div class="metric-card">
        <p class="metric-title">CPU Usage</p>
        <h2>{{ cpuUsage }}%</h2>

        <div class="progress-bar">
          <div
            class="progress-fill cpu-fill"
            :style="{ width: cpuUsage + '%' }"
          ></div>
        </div>
      </div>

      <div class="metric-card">
        <p class="metric-title">Memory Usage</p>
        <h2>{{ memoryUsage }}%</h2>

        <div class="progress-bar">
          <div
            class="progress-fill memory-fill"
            :style="{ width: memoryUsage + '%' }"
          ></div>
        </div>
      </div>

      <div class="metric-card">
        <p class="metric-title">Server Status</p>

        <h2
          :class="{
            healthy: overallStatus === 'Healthy',
            warning: overallStatus === 'Warning',
            down: overallStatus === 'Down'
          }"
        >
          {{ overallStatus }}
        </h2>

        <p class="metric-description">
          Backend health monitoring
        </p>
      </div>

      <div class="metric-card">
        <div class="service-icon">S</div>

        <p class="metric-title">Running Services</p>
        <h2>{{ runningCount }} / {{ services.length }}</h2>

        <p class="metric-description">
          Active infrastructure services
        </p>
      </div>
    </div>

    <!-- Live Performance Chart -->
    <section class="dashboard-section chart-section">
      <h2>Live Performance Monitoring</h2>

      <div class="chart-legend">
        <span class="cpu-label">● CPU Usage</span>
        <span class="memory-label">● Memory Usage</span>
      </div>

      <svg
        class="performance-chart"
        viewBox="0 0 500 180"
        preserveAspectRatio="none"
      >
        <line
          x1="0"
          y1="20"
          x2="500"
          y2="20"
          class="grid-line"
        />

        <line
          x1="0"
          y1="60"
          x2="500"
          y2="60"
          class="grid-line"
        />

        <line
          x1="0"
          y1="100"
          x2="500"
          y2="100"
          class="grid-line"
        />

        <line
          x1="0"
          y1="150"
          x2="500"
          y2="150"
          class="grid-line"
        />

        <polyline
          :points="createChartPoints(cpuHistory)"
          class="cpu-line"
        />

        <polyline
          :points="createChartPoints(memoryHistory)"
          class="memory-line"
        />
      </svg>

      <p class="chart-description">
        Latest {{ cpuHistory.length }} readings
        · Refreshes every 5 seconds
      </p>
    </section>

    <!-- Service Monitoring -->
    <section class="dashboard-section">
      <h2>Service Monitoring</h2>

      <div
        v-for="service in services"
        :key="service.id"
        class="service-row"
      >
        <strong>{{ service.name }}</strong>

        <div class="service-actions">
          <span
            class="status-badge"
            :class="service.running ? 'status-healthy' : 'status-down'"
          >
            {{ service.running ? "Healthy" : "Down" }}
          </span>

          <button
            class="service-button"
            :class="service.running ? 'stop-button' : 'start-button'"
            @click="toggleService(service)"
          >
            {{ service.running ? "Stop" : "Start" }}
          </button>
        </div>
      </div>
    </section>

    <!-- Recent Alerts -->
    <section class="dashboard-section alerts-section">
      <h2>Recent Alerts</h2>

      <div v-if="alerts.length === 0">
        <p>No alerts yet. System is being monitored.</p>
      </div>

      <div
        v-for="alert in alerts"
        :key="alert.id"
        class="alert-item"
      >
        <span>{{ alert.message }}</span>
        <small>{{ alert.time }}</small>
      </div>
    </section>
  </div>
</template>

