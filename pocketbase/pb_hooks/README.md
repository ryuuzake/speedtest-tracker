# Speedtest Tracker API Documentation

This document describes the comprehensive API implementation for the Speedtest Tracker application built with PocketBase hooks. All endpoints follow REST conventions and return JSON responses.

## Overview

The API provides all functionality described in the REQUIREMENT.md specification:

- Speed test execution and management
- Results storage and retrieval with filtering
- Data visualization and statistics
- Export capabilities (JSON, CSV, XML)
- Notification system integration
- Settings and configuration management
- Admin interface endpoints
- Authentication and authorization
- Scheduled testing and automation
- Health monitoring

## Authentication

All API endpoints (except health/version) require authentication. The API supports:

### Authentication Methods

1. **Bearer Token** (User authentication)
   ```
   Authorization: Bearer <jwt_token>
   ```

2. **API Key** (Service authentication)
   ```
   X-API-Key: <api_key>
   ```

3. **PocketBase Session** (Web application)
   - Automatic authentication via PocketBase user session

### Permissions

The API implements role-based access control:

- **User**: Read access to results and stats, can create tests
- **Manager**: Full CRUD access to results, settings read access
- **Admin**: Full access to all endpoints including admin functions

## Core API Endpoints

### Speed Test Execution

#### POST /api/speedtest/run
Execute a new speed test.

**Request Body:**
```json
{
  "scheduled": false
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "abc123",
    "timestamp": "2024-01-01T12:00:00Z",
    "downloadSpeed": 85.5,
    "uploadSpeed": 42.3,
    "ping": 15.2,
    "jitter": 2.1,
    "server": "Test Server (LibreSpeed)",
    "status": "completed",
    "scheduled": false,
    "service": "LibreSpeed"
  }
}
```

#### GET /api/speedtest/status
Get current speed test status.

**Response:**
```json
{
  "success": true,
  "data": {
    "isRunning": false,
    "currentTest": null,
    "runningCount": 0
  }
}
```

#### POST /api/speedtest/stop
Stop a running speed test.

**Request Body:**
```json
{
  "testId": "abc123"
}
```

### Results Management

#### GET /api/results
Get speed test results with filtering and pagination.

**Query Parameters:**
- `page` (default: 1)
- `perPage` (default: 50, max: 1000)
- `startDate` (ISO 8601 format)
- `endDate` (ISO 8601 format)
- `status` (completed, running, failed, pending)
- `minDownload`, `maxDownload` (Mbps)
- `minUpload`, `maxUpload` (Mbps)
- `minPing`, `maxPing` (ms)
- `scheduled` (boolean)
- `service` (string)

**Response:**
```json
{
  "success": true,
  "data": [...],
  "pagination": {
    "page": 1,
    "perPage": 50,
    "totalItems": 150,
    "totalPages": 3
  }
}
```

#### GET /api/results/:id
Get a single speed test result.

#### PUT /api/results/:id
Update a speed test result (comments, status).

**Request Body:**
```json
{
  "comments": "Updated comment",
  "status": "completed"
}
```

#### DELETE /api/results/:id
Delete a speed test result.

#### POST /api/results/bulk-delete
Delete multiple results based on filters.

**Request Body:**
```json
{
  "startDate": "2024-01-01T00:00:00Z",
  "endDate": "2024-01-31T23:59:59Z",
  "status": "failed",
  "ids": ["id1", "id2", "id3"]
}
```

### Statistics and Visualization

#### GET /api/stats
Get aggregated statistics.

**Query Parameters:**
- `startDate` (ISO 8601 format)
- `endDate` (ISO 8601 format)

**Response:**
```json
{
  "success": true,
  "data": {
    "totalTests": 150,
    "completedTests": 145,
    "failedTests": 5,
    "averageDownload": 85.2,
    "averageUpload": 42.1,
    "averagePing": 15.8,
    "minDownload": 12.5,
    "maxDownload": 120.0,
    "minUpload": 5.2,
    "maxUpload": 55.8,
    "minPing": 8.1,
    "maxPing": 45.2
  }
}
```

#### GET /api/stats/charts
Get data for chart visualization.

**Query Parameters:**
- `range` (24h, 7d, 30d - default: 24h)

**Response:**
```json
{
  "success": true,
  "data": {
    "range": "24h",
    "data": [
      {
        "timestamp": "2024-01-01T12:00:00Z",
        "download": 85.5,
        "upload": 42.3,
        "ping": 15.2,
        "jitter": 2.1
      }
    ]
  }
}
```

#### GET /api/stats/latest
Get latest test results and percentage changes.

**Response:**
```json
{
  "success": true,
  "data": {
    "latest": {...},
    "previous": {...},
    "changes": {
      "download": 5.2,
      "upload": -2.1,
      "ping": 0.8
    }
  }
}
```

### Data Export

#### GET /api/export/:format
Export results in various formats.

**Formats:** json, csv, xml

**Query Parameters:** Same as GET /api/results

**Response:** File download with appropriate MIME type

### Notifications

#### POST /api/notifications/test
Send a test notification.

**Request Body:**
```json
{
  "channel": "email",
  "config": {
    "recipient": "user@example.com"
  }
}
```

#### GET /api/notifications/channels
Get available notification channels.

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "browser",
      "name": "Browser Notifications",
      "enabled": true
    },
    {
      "id": "email",
      "name": "Email",
      "enabled": true
    }
  ]
}
```

### Settings and Configuration

#### GET /api/settings
Get application settings.

**Response:**
```json
{
  "success": true,
  "data": {
    "speedtest": {
      "schedule": {
        "enabled": false,
        "interval": 30,
        "times": ["09:00", "12:00", "18:00"]
      },
      "service": "LibreSpeed",
      "timeout": 60
    },
    "thresholds": {
      "download": { "min": 25, "max": 1000 },
      "upload": { "min": 5, "max": 1000 },
      "ping": { "min": 0, "max": 100 }
    },
    "notifications": {
      "onComplete": false,
      "onFailure": true,
      "onThreshold": true
    },
    "retention": {
      "enabled": true,
      "days": 365,
      "autoCleanup": true
    }
  }
}
```

#### PUT /api/settings
Update application settings.

**Request Body:** Updated settings object

### Scheduler and Automation

#### GET /api/scheduler/status
Get scheduler status.

**Response:**
```json
{
  "success": true,
  "data": {
    "enabled": true,
    "settings": {...},
    "activeIntervals": ["interval", "time-0", "time-1"],
    "nextScheduledTests": [
      {
        "type": "interval",
        "time": "2024-01-01T12:30:00Z",
        "description": "Next interval test in 30 minutes"
      }
    ]
  }
}
```

#### POST /api/scheduler/start
Start the scheduler.

#### POST /api/scheduler/stop
Stop the scheduler.

#### PUT /api/scheduler/settings
Update scheduler settings.

**Request Body:**
```json
{
  "enabled": true,
  "interval": 30,
  "times": ["09:00", "12:00", "18:00"],
  "service": "LibreSpeed"
}
```

#### POST /api/scheduler/test-now
Run a manual scheduled test.

### Admin Interface

#### GET /api/admin/dashboard
Get admin dashboard data.

**Response:**
```json
{
  "success": true,
  "data": {
    "stats": {
      "total": 150,
      "completed": 145,
      "failed": 5,
      "running": 0
    },
    "recentActivity": [...],
    "systemHealth": {
      "status": "healthy",
      "uptime": "24h 15m",
      "lastTest": "2024-01-01T12:00:00Z"
    }
  }
}
```

#### POST /api/admin/cleanup
Clean up old test results.

**Request Body:**
```json
{
  "daysOld": 365
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "deletedCount": 25,
    "cutoffDate": "2023-01-01T12:00:00Z"
  }
}
```

### Authentication Management

#### GET /api/auth/session
Get current user session information.

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "user123",
    "email": "user@example.com",
    "role": "admin",
    "permissions": {
      "canCreateTests": true,
      "canUpdateResults": true,
      "canDeleteResults": true,
      "canAccessSettings": true,
      "canUpdateSettings": true,
      "canAccessAdmin": true
    }
  }
}
```

#### POST /api/auth/api-keys
Create a new API key (admin only).

**Request Body:**
```json
{
  "name": "Integration Key",
  "permissions": ["results:read", "stats:read"]
}
```

#### GET /api/auth/api-keys
List API keys (admin only).

#### DELETE /api/auth/api-keys/:id
Delete an API key (admin only).

### System Health

#### GET /api/health
Health check endpoint (public).

**Response:**
```json
{
  "success": true,
  "data": {
    "status": "healthy",
    "timestamp": "2024-01-01T12:00:00Z",
    "version": "1.0.0",
    "database": "connected"
  }
}
```

#### GET /api/version
Get API version information (public).

#### GET /api/system/health
Extended system health check.

**Response:**
```json
{
  "success": true,
  "data": {
    "status": "healthy",
    "timestamp": "2024-01-01T12:00:00Z",
    "scheduler": {
      "enabled": true,
      "activeIntervals": 3,
      "nextTests": [...]
    },
    "alerts": [],
    "uptime": "24h 15m"
  }
}
```

## Rate Limiting

All API endpoints are rate-limited to 100 requests per minute per IP address. Responses include rate limit headers:

```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1640995200
```

## Error Responses

All error responses follow this format:

```json
{
  "success": false,
  "error": "Error description",
  "code": "ERROR_CODE"
}
```

### HTTP Status Codes

- `200` - Success
- `400` - Bad Request
- `401` - Unauthorized
- `403` - Forbidden
- `404` - Not Found
- `429` - Too Many Requests
- `500` - Internal Server Error
- `503` - Service Unavailable

## CORS Support

The API includes full CORS support for cross-origin requests:

```
Access-Control-Allow-Origin: *
Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS
Access-Control-Allow-Headers: Content-Type, Authorization, X-API-Key
Access-Control-Allow-Credentials: true
```

## Audit Logging

All API operations are logged for audit purposes, including:

- User authentication events
- CRUD operations on results
- Settings changes
- Admin actions
- API key usage

## Implementation Features

### Security Features
- JWT token validation
- API key authentication
- Role-based access control
- Rate limiting per IP/user agent
- CORS protection
- Input validation and sanitization
- Audit logging

### Performance Features
- Efficient filtering and pagination
- Response caching headers
- Optimized database queries
- Bulk operations support
- Streaming for large exports

### Reliability Features
- Comprehensive error handling
- Health monitoring
- Automatic retry mechanisms
- Data validation
- Transaction safety

### Automation Features
- Scheduled testing (interval and time-based)
- Automatic data cleanup
- Health monitoring
- Threshold violation detection
- Multi-channel notifications

This API implementation provides a complete backend for the Speedtest Tracker application, supporting all features described in the REQUIREMENT.md specification while maintaining modern API standards and best practices.