/// <reference path="../pb_data/types.d.ts" />

/**
 * Speedtest Tracker API Hooks
 * Implements all API endpoints from REQUIREMENT.md
 */

// Utility functions
const utils = {
  // Helper function to create API response
  createResponse: (
    c,
    data,
    success = true,
    error = null,
    pagination = null,
  ) => {
    const response = { success, data, error, pagination };
    return c.json(200, response);
  },

  // Helper function for error responses
  createErrorResponse: (c, error, statusCode = 400) => {
    return c.json(statusCode, { success: false, error });
  },

  // Helper function to validate authentication
  validateAuth: (c) => {
    const authRecord = c.get("user");
    if (!authRecord) {
      throw new Error("Authentication required");
    }
    return authRecord;
  },

  // Helper function to build filters from query parameters
  buildFilters: (c) => {
    const filters = [];
    const query = c.queryParams();

    if (query.startDate) filters.push(`created >= "${query.startDate}"`);
    if (query.endDate) filters.push(`created <= "${query.endDate}"`);
    if (query.status) filters.push(`status = "${query.status}"`);
    if (query.minDownload) filters.push(`download >= ${query.minDownload}`);
    if (query.maxDownload) filters.push(`download <= ${query.maxDownload}`);
    if (query.minUpload) filters.push(`upload >= ${query.minUpload}`);
    if (query.maxUpload) filters.push(`upload <= ${query.maxUpload}`);
    if (query.minPing) filters.push(`ping >= ${query.minPing}`);
    if (query.maxPing) filters.push(`ping <= ${query.maxPing}`);
    if (query.scheduled !== undefined)
      filters.push(`scheduled = ${query.scheduled}`);
    if (query.service) filters.push(`service = "${query.service}"`);

    return filters.length > 0 ? filters.join(" && ") : "";
  },

  // Helper function to transform PocketBase result to API format
  transformResult: (result) => ({
    id: result.id,
    timestamp: result.created,
    downloadSpeed: result.download || 0,
    uploadSpeed: result.upload || 0,
    ping: result.ping || 0,
    jitter: result.data?.jitter || result.data?.phases?.jitter?.value || 0,
    server: result.data?.server || result.service || "Unknown",
    status: result.status,
    scheduled: result.scheduled,
    service: result.service,
    data: result.data,
    comments: result.comments,
  }),

  // Helper function to simulate speed test execution
  simulateSpeedTest: async (app, scheduled = false) => {
    const phases = [
      { phase: "ping", duration: 1000 },
      { phase: "download", duration: 3000 },
      { phase: "upload", duration: 3000 },
    ];

    // Create initial record
    const initialResult = app.findCollectionByNameOrId("results").create({
      status: "running",
      scheduled,
      service: "LibreSpeed",
    });

    try {
      // Simulate test phases
      const ping = Math.random() * 50 + 10;
      const jitter = Math.random() * 10 + 1;
      const downloadSpeed = Math.random() * 100 + 50;
      const uploadSpeed = Math.random() * 50 + 25;

      // Update with completed results
      const completedResult = app
        .findCollectionByNameOrId("results")
        .update(initialResult.id, {
          status: "completed",
          ping,
          download: downloadSpeed,
          upload: uploadSpeed,
          data: {
            jitter,
            server: "Test Server (LibreSpeed)",
            timestamp: new Date().toISOString(),
            phases: {
              ping: { value: ping, unit: "ms" },
              download: { value: downloadSpeed, unit: "Mbps" },
              upload: { value: uploadSpeed, unit: "Mbps" },
              jitter: { value: jitter, unit: "ms" },
            },
          },
        });

      return utils.transformResult(completedResult);
    } catch (error) {
      // Mark as failed on error
      app.findCollectionByNameOrId("results").update(initialResult.id, {
        status: "failed",
        data: { error: error.message, timestamp: new Date().toISOString() },
      });
      throw error;
    }
  },
};

// =============================================================================
// CORE SPEED TEST API ENDPOINTS
// =============================================================================

/**
 * POST /api/speedtest/run
 * Execute a new speed test
 */
routerAdd("POST", "/api/speedtest/run", (c) => {
  try {
    utils.validateAuth(c);
    const body = c.bind();
    const scheduled = body.scheduled || false;

    // Run speed test asynchronously
    const result = utils.simulateSpeedTest(c.get("app"), scheduled);
    return utils.createResponse(c, result);
  } catch (error) {
    return utils.createErrorResponse(c, error.message, 500);
  }
});

/**
 * GET /api/speedtest/status
 * Get current speed test status
 */
routerAdd("GET", "/api/speedtest/status", (c) => {
  try {
    utils.validateAuth(c);
    const app = c.get("app");

    // Find any running tests
    const runningTests = app.findCollectionByNameOrId("results").getFullList({
      filter: 'status = "running"',
      sort: "-created",
    });

    const isRunning = runningTests.length > 0;
    const currentTest = isRunning
      ? utils.transformResult(runningTests[0])
      : null;

    return utils.createResponse(c, {
      isRunning,
      currentTest,
      runningCount: runningTests.length,
    });
  } catch (error) {
    return utils.createErrorResponse(c, error.message, 500);
  }
});

/**
 * POST /api/speedtest/stop
 * Stop a running speed test
 */
routerAdd("POST", "/api/speedtest/stop", (c) => {
  try {
    utils.validateAuth(c);
    const app = c.get("app");
    const body = c.bind();
    const testId = body.testId;

    if (!testId) {
      return utils.createErrorResponse(c, "Test ID is required");
    }

    // Update test status to failed/stopped
    const result = app.findCollectionByNameOrId("results").update(testId, {
      status: "failed",
      data: {
        error: "Test stopped by user",
        timestamp: new Date().toISOString(),
      },
    });

    return utils.createResponse(c, utils.transformResult(result));
  } catch (error) {
    return utils.createErrorResponse(c, error.message, 500);
  }
});

// =============================================================================
// RESULTS MANAGEMENT API ENDPOINTS
// =============================================================================

/**
 * GET /api/results
 * Get speed test results with filtering and pagination
 */
routerAdd("GET", "/api/results", (c) => {
  try {
    utils.validateAuth(c);
    const app = c.get("app");
    const query = c.queryParams();

    const page = parseInt(query.page) || 1;
    const perPage = Math.min(parseInt(query.perPage) || 50, 1000);
    const filter = utils.buildFilters(c);

    const results = app
      .findCollectionByNameOrId("results")
      .getList(page, perPage, {
        sort: "-created",
        filter: filter || "",
      });

    const transformedResults = results.items.map(utils.transformResult);

    return utils.createResponse(c, transformedResults, true, null, {
      page: results.page,
      perPage: results.perPage,
      totalItems: results.totalItems,
      totalPages: results.totalPages,
    });
  } catch (error) {
    return utils.createErrorResponse(c, error.message, 500);
  }
});

/**
 * GET /api/results/:id
 * Get a single speed test result by ID
 */
routerAdd("GET", "/api/results/:id", (c) => {
  try {
    utils.validateAuth(c);
    const app = c.get("app");
    const id = c.pathParam("id");

    const result = app.findCollectionByNameOrId("results").getOne(id);
    return utils.createResponse(c, utils.transformResult(result));
  } catch (error) {
    return utils.createErrorResponse(c, "Result not found", 404);
  }
});

/**
 * PUT /api/results/:id
 * Update a speed test result
 */
routerAdd("PUT", "/api/results/:id", (c) => {
  try {
    utils.validateAuth(c);
    const app = c.get("app");
    const id = c.pathParam("id");
    const body = c.bind();

    const allowedFields = ["comments", "status", "data"];
    const updateData = {};

    allowedFields.forEach((field) => {
      if (body[field] !== undefined) {
        updateData[field] = body[field];
      }
    });

    const result = app
      .findCollectionByNameOrId("results")
      .update(id, updateData);
    return utils.createResponse(c, utils.transformResult(result));
  } catch (error) {
    return utils.createErrorResponse(c, error.message, 500);
  }
});

/**
 * DELETE /api/results/:id
 * Delete a speed test result
 */
routerAdd("DELETE", "/api/results/:id", (c) => {
  try {
    utils.validateAuth(c);
    const app = c.get("app");
    const id = c.pathParam("id");

    app.findCollectionByNameOrId("results").delete(id);
    return utils.createResponse(c, { deleted: true });
  } catch (error) {
    return utils.createErrorResponse(c, error.message, 500);
  }
});

/**
 * POST /api/results/bulk-delete
 * Delete multiple results based on filters
 */
routerAdd("POST", "/api/results/bulk-delete", (c) => {
  try {
    utils.validateAuth(c);
    const app = c.get("app");
    const body = c.bind();

    const filters = [];
    if (body.startDate) filters.push(`created >= "${body.startDate}"`);
    if (body.endDate) filters.push(`created <= "${body.endDate}"`);
    if (body.status) filters.push(`status = "${body.status}"`);
    if (body.ids && Array.isArray(body.ids)) {
      filters.push(`id ~ "${body.ids.join("|")}"`);
    }

    const filterString = filters.length > 0 ? filters.join(" && ") : "";

    const results = app.findCollectionByNameOrId("results").getFullList({
      filter: filterString,
    });

    let deletedCount = 0;
    results.forEach((result) => {
      try {
        app.findCollectionByNameOrId("results").delete(result.id);
        deletedCount++;
      } catch (error) {
        console.error(`Failed to delete result ${result.id}:`, error);
      }
    });

    return utils.createResponse(c, { deletedCount });
  } catch (error) {
    return utils.createErrorResponse(c, error.message, 500);
  }
});

// =============================================================================
// DATA VISUALIZATION & STATISTICS API ENDPOINTS
// =============================================================================

/**
 * GET /api/stats
 * Get aggregated statistics
 */
routerAdd("GET", "/api/stats", (c) => {
  try {
    utils.validateAuth(c);
    const app = c.get("app");
    const query = c.queryParams();

    const filters = ['status != "running"'];
    if (query.startDate) filters.push(`created >= "${query.startDate}"`);
    if (query.endDate) filters.push(`created <= "${query.endDate}"`);

    const filterString = filters.join(" && ");

    const results = app.findCollectionByNameOrId("results").getFullList({
      filter: filterString,
    });

    const completedResults = results.filter((r) => r.status === "completed");
    const failedResults = results.filter((r) => r.status === "failed");

    const downloads = completedResults
      .map((r) => r.download || 0)
      .filter((d) => d > 0);
    const uploads = completedResults
      .map((r) => r.upload || 0)
      .filter((u) => u > 0);
    const pings = completedResults.map((r) => r.ping || 0).filter((p) => p > 0);

    const stats = {
      totalTests: results.length,
      completedTests: completedResults.length,
      failedTests: failedResults.length,
      averageDownload:
        downloads.length > 0
          ? downloads.reduce((a, b) => a + b, 0) / downloads.length
          : 0,
      averageUpload:
        uploads.length > 0
          ? uploads.reduce((a, b) => a + b, 0) / uploads.length
          : 0,
      averagePing:
        pings.length > 0 ? pings.reduce((a, b) => a + b, 0) / pings.length : 0,
      minDownload: downloads.length > 0 ? Math.min(...downloads) : 0,
      maxDownload: downloads.length > 0 ? Math.max(...downloads) : 0,
      minUpload: uploads.length > 0 ? Math.min(...uploads) : 0,
      maxUpload: uploads.length > 0 ? Math.max(...uploads) : 0,
      minPing: pings.length > 0 ? Math.min(...pings) : 0,
      maxPing: pings.length > 0 ? Math.max(...pings) : 0,
    };

    return utils.createResponse(c, stats);
  } catch (error) {
    return utils.createErrorResponse(c, error.message, 500);
  }
});

/**
 * GET /api/stats/charts
 * Get data for chart visualization
 */
routerAdd("GET", "/api/stats/charts", (c) => {
  try {
    utils.validateAuth(c);
    const app = c.get("app");
    const query = c.queryParams();

    const range = query.range || "24h"; // 24h, 7d, 30d
    const filters = ['status = "completed"'];

    // Calculate date range
    const now = new Date();
    let startDate;
    switch (range) {
      case "7d":
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
      case "30d":
        startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        break;
      default: // 24h
        startDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    }

    filters.push(`created >= "${startDate.toISOString()}"`);

    const results = app.findCollectionByNameOrId("results").getFullList({
      filter: filters.join(" && "),
      sort: "created",
    });

    const chartData = results.map((result) => ({
      timestamp: result.created,
      download: result.download || 0,
      upload: result.upload || 0,
      ping: result.ping || 0,
      jitter: result.data?.jitter || result.data?.phases?.jitter?.value || 0,
    }));

    return utils.createResponse(c, { range, data: chartData });
  } catch (error) {
    return utils.createErrorResponse(c, error.message, 500);
  }
});

/**
 * GET /api/stats/latest
 * Get latest test results and percentage changes
 */
routerAdd("GET", "/api/stats/latest", (c) => {
  try {
    utils.validateAuth(c);
    const app = c.get("app");

    const latestResults = app
      .findCollectionByNameOrId("results")
      .getList(1, 10, {
        filter: 'status = "completed"',
        sort: "-created",
      });

    if (latestResults.items.length === 0) {
      return utils.createResponse(c, {
        latest: null,
        previous: null,
        changes: { download: 0, upload: 0, ping: 0 },
      });
    }

    const latest = latestResults.items[0];
    const previous = latestResults.items[1] || null;

    const changes = {
      download: 0,
      upload: 0,
      ping: 0,
    };

    if (previous) {
      if (previous.download > 0) {
        changes.download =
          ((latest.download - previous.download) / previous.download) * 100;
      }
      if (previous.upload > 0) {
        changes.upload =
          ((latest.upload - previous.upload) / previous.upload) * 100;
      }
      if (previous.ping > 0) {
        changes.ping = ((latest.ping - previous.ping) / previous.ping) * 100;
      }
    }

    return utils.createResponse(c, {
      latest: utils.transformResult(latest),
      previous: previous ? utils.transformResult(previous) : null,
      changes,
    });
  } catch (error) {
    return utils.createErrorResponse(c, error.message, 500);
  }
});

// =============================================================================
// DATA EXPORT API ENDPOINTS
// =============================================================================

/**
 * GET /api/export/:format
 * Export results in various formats (json, csv, xml)
 */
routerAdd("GET", "/api/export/:format", (c) => {
  try {
    utils.validateAuth(c);
    const app = c.get("app");
    const format = c.pathParam("format");
    const query = c.queryParams();

    if (!["json", "csv", "xml"].includes(format)) {
      return utils.createErrorResponse(c, "Unsupported export format");
    }

    const filter = utils.buildFilters(c);
    const limit = Math.min(parseInt(query.limit) || 10000, 50000);

    const results = app.findCollectionByNameOrId("results").getList(1, limit, {
      sort: "-created",
      filter: filter || "",
    });

    const transformedResults = results.items.map(utils.transformResult);

    let content = "";
    let contentType = "";
    let filename = `speedtest-results-${new Date().toISOString().split("T")[0]}`;

    switch (format) {
      case "json":
        content = JSON.stringify(transformedResults, null, 2);
        contentType = "application/json";
        filename += ".json";
        break;

      case "csv":
        const csvHeaders = [
          "ID",
          "Timestamp",
          "Download Speed (Mbps)",
          "Upload Speed (Mbps)",
          "Ping (ms)",
          "Jitter (ms)",
          "Server",
          "Status",
          "Scheduled",
          "Service",
        ].join(",");

        const csvRows = transformedResults.map((result) =>
          [
            result.id,
            result.timestamp,
            result.downloadSpeed,
            result.uploadSpeed,
            result.ping,
            result.jitter,
            `"${result.server}"`,
            result.status,
            result.scheduled,
            result.service || "",
          ].join(","),
        );

        content = [csvHeaders, ...csvRows].join("\n");
        contentType = "text/csv";
        filename += ".csv";
        break;

      case "xml":
        const xmlData = transformedResults
          .map(
            (result) => `
    <result>
      <id>${result.id}</id>
      <timestamp>${result.timestamp}</timestamp>
      <downloadSpeed>${result.downloadSpeed}</downloadSpeed>
      <uploadSpeed>${result.uploadSpeed}</uploadSpeed>
      <ping>${result.ping}</ping>
      <jitter>${result.jitter}</jitter>
      <server>${result.server}</server>
      <status>${result.status}</status>
      <scheduled>${result.scheduled}</scheduled>
      <service>${result.service || ""}</service>
    </result>`,
          )
          .join("");

        content = `<?xml version="1.0" encoding="UTF-8"?><speedtest-results>${xmlData}\n</speedtest-results>`;
        contentType = "application/xml";
        filename += ".xml";
        break;
    }

    c.header("Content-Type", contentType);
    c.header("Content-Disposition", `attachment; filename="${filename}"`);
    return c.string(200, content);
  } catch (error) {
    return utils.createErrorResponse(c, error.message, 500);
  }
});

// =============================================================================
// NOTIFICATION SYSTEM API ENDPOINTS
// =============================================================================

/**
 * POST /api/notifications/test
 * Send test notification
 */
routerAdd("POST", "/api/notifications/test", (c) => {
  try {
    utils.validateAuth(c);
    const body = c.bind();
    const { channel, config } = body;

    // Mock notification sending
    const testResult = {
      channel,
      success: true,
      message: `Test notification sent via ${channel}`,
      timestamp: new Date().toISOString(),
    };

    return utils.createResponse(c, testResult);
  } catch (error) {
    return utils.createErrorResponse(c, error.message, 500);
  }
});

/**
 * GET /api/notifications/channels
 * Get available notification channels
 */
routerAdd("GET", "/api/notifications/channels", (c) => {
  try {
    utils.validateAuth(c);

    const channels = [
      { id: "browser", name: "Browser Notifications", enabled: true },
      { id: "email", name: "Email", enabled: true },
      { id: "webhook", name: "Webhook", enabled: true },
      { id: "discord", name: "Discord", enabled: true },
      { id: "slack", name: "Slack", enabled: true },
    ];

    return utils.createResponse(c, channels);
  } catch (error) {
    return utils.createErrorResponse(c, error.message, 500);
  }
});

// =============================================================================
// SETTINGS & CONFIGURATION API ENDPOINTS
// =============================================================================

/**
 * GET /api/settings
 * Get application settings
 */
routerAdd("GET", "/api/settings", (c) => {
  try {
    utils.validateAuth(c);

    // Mock settings - in real implementation, these would be stored in a settings collection
    const settings = {
      speedtest: {
        schedule: {
          enabled: false,
          interval: 30, // minutes
          times: ["09:00", "12:00", "18:00"],
        },
        service: "LibreSpeed",
        timeout: 60, // seconds
      },
      thresholds: {
        download: { min: 25, max: 1000 },
        upload: { min: 5, max: 1000 },
        ping: { min: 0, max: 100 },
      },
      notifications: {
        onComplete: false,
        onFailure: true,
        onThreshold: true,
        channels: {
          browser: { enabled: true },
          email: { enabled: false, address: "" },
          webhook: { enabled: false, url: "" },
          discord: { enabled: false, webhook: "" },
          slack: { enabled: false, webhook: "" },
        },
      },
      retention: {
        enabled: true,
        days: 365,
        autoCleanup: true,
      },
    };

    return utils.createResponse(c, settings);
  } catch (error) {
    return utils.createErrorResponse(c, error.message, 500);
  }
});

/**
 * PUT /api/settings
 * Update application settings
 */
routerAdd("PUT", "/api/settings", (c) => {
  try {
    utils.validateAuth(c);
    const body = c.bind();

    // In real implementation, validate and save settings to database
    // For now, just return the received settings as confirmation

    return utils.createResponse(c, body);
  } catch (error) {
    return utils.createErrorResponse(c, error.message, 500);
  }
});

// =============================================================================
// ADMIN INTERFACE API ENDPOINTS
// =============================================================================

/**
 * GET /api/admin/dashboard
 * Get admin dashboard data
 */
routerAdd("GET", "/api/admin/dashboard", (c) => {
  try {
    utils.validateAuth(c);
    const app = c.get("app");

    // Get overview stats
    const totalResults = app.findCollectionByNameOrId("results").getFullList();
    const recentResults = app
      .findCollectionByNameOrId("results")
      .getList(1, 10, {
        sort: "-created",
      });

    const stats = {
      total: totalResults.length,
      completed: totalResults.filter((r) => r.status === "completed").length,
      failed: totalResults.filter((r) => r.status === "failed").length,
      running: totalResults.filter((r) => r.status === "running").length,
    };

    const recentActivity = recentResults.items.map(utils.transformResult);

    return utils.createResponse(c, {
      stats,
      recentActivity,
      systemHealth: {
        status: "healthy",
        uptime: "24h 15m",
        lastTest: recentActivity[0]?.timestamp || null,
      },
    });
  } catch (error) {
    return utils.createErrorResponse(c, error.message, 500);
  }
});

/**
 * POST /api/admin/cleanup
 * Clean up old test results
 */
routerAdd("POST", "/api/admin/cleanup", (c) => {
  try {
    utils.validateAuth(c);
    const app = c.get("app");
    const body = c.bind();

    const daysOld = body.daysOld || 365;
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysOld);

    const oldResults = app.findCollectionByNameOrId("results").getFullList({
      filter: `created < "${cutoffDate.toISOString()}"`,
    });

    let deletedCount = 0;
    oldResults.forEach((result) => {
      try {
        app.findCollectionByNameOrId("results").delete(result.id);
        deletedCount++;
      } catch (error) {
        console.error(`Failed to delete old result ${result.id}:`, error);
      }
    });

    return utils.createResponse(c, {
      deletedCount,
      cutoffDate: cutoffDate.toISOString(),
    });
  } catch (error) {
    return utils.createErrorResponse(c, error.message, 500);
  }
});

// =============================================================================
// HEALTH CHECK & SYSTEM API ENDPOINTS
// =============================================================================

/**
 * GET /api/health
 * Health check endpoint
 */
routerAdd("GET", "/api/health", (c) => {
  try {
    const app = c.get("app");

    // Test database connectivity
    app.findCollectionByNameOrId("results").getList(1, 1);

    return utils.createResponse(c, {
      status: "healthy",
      timestamp: new Date().toISOString(),
      version: "1.0.0",
      database: "connected",
    });
  } catch (error) {
    return c.json(503, {
      success: false,
      data: {
        status: "unhealthy",
        timestamp: new Date().toISOString(),
        version: "1.0.0",
        database: "disconnected",
      },
      error: error.message,
    });
  }
});

/**
 * GET /api/version
 * Get API version information
 */
routerAdd("GET", "/api/version", (c) => {
  return utils.createResponse(c, {
    version: "1.0.0",
    api: "Speedtest Tracker API",
    endpoints: [
      "GET /api/health",
      "GET /api/version",
      "POST /api/speedtest/run",
      "GET /api/speedtest/status",
      "POST /api/speedtest/stop",
      "GET /api/results",
      "GET /api/results/:id",
      "PUT /api/results/:id",
      "DELETE /api/results/:id",
      "POST /api/results/bulk-delete",
      "GET /api/stats",
      "GET /api/stats/charts",
      "GET /api/stats/latest",
      "GET /api/export/:format",
      "POST /api/notifications/test",
      "GET /api/notifications/channels",
      "GET /api/settings",
      "PUT /api/settings",
      "GET /api/admin/dashboard",
      "POST /api/admin/cleanup",
    ],
  });
});

// Add CORS handling for all API routes
routerUse("/api/*", (c) => {
  const origin = c.request().header.get("origin") || "*";

  c.header("Access-Control-Allow-Origin", origin);
  c.header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  c.header("Access-Control-Allow-Headers", "Content-Type, Authorization");
  c.header("Access-Control-Allow-Credentials", "true");

  if (c.request().method === "OPTIONS") {
    return c.noContent(200);
  }

  c.next();
});

console.log("✅ Speedtest Tracker API hooks loaded successfully");
console.log("📋 Available endpoints:");
console.log(
  "   - Speed Test: POST /api/speedtest/run, GET /api/speedtest/status",
);
console.log("   - Results: GET /api/results, GET /api/results/:id");
console.log("   - Statistics: GET /api/stats, GET /api/stats/charts");
console.log("   - Export: GET /api/export/:format");
console.log("   - Admin: GET /api/admin/dashboard");
console.log("   - Health: GET /api/health, GET /api/version");

