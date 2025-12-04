// Standalone Usage Tracking Service
// Deploy this separately on Render - keeps proxy fast and clean

const express = require('express');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3001;

// Trust proxy
app.set('trust proxy', 1);

// Enable CORS for all origins
app.use(cors());
app.use(express.json());

// ============================================
// PASSWORD CONFIGURATION
// ============================================
// Change this to your desired password!
const ADMIN_PASSWORD = 'MyStatsPassword123';

// ============================================
// USAGE TRACKING DATA
// ============================================
const usageStats = {
    portalOpens: 0,
    uniqueUsers: new Set(),
    totalSessions: 0,
    userActivity: [],
    startTime: Date.now()
};

// Keep last 200 activities
function addActivity(ip, action, details = '') {
    usageStats.userActivity.unshift({
        ip: ip.substring(0, 10) + '...', // Partial IP for privacy
        action: action,
        details: details.substring(0, 100), // Truncate long details
        timestamp: new Date().toISOString()
    });
    
    if (usageStats.userActivity.length > 200) {
        usageStats.userActivity.pop();
    }
}

// ============================================
// TRACKING ENDPOINTS (CORS enabled - anyone can send)
// ============================================

// Track portal open
app.post('/api/track/open', (req, res) => {
    const clientIP = req.ip || req.connection.remoteAddress;
    
    usageStats.portalOpens++;
    usageStats.uniqueUsers.add(clientIP);
    usageStats.totalSessions++;
    
    addActivity(clientIP, 'PORTAL_OPEN', 'User opened research portal');
    
    res.json({ success: true, message: 'Tracked portal open' });
});

// Track site access
app.post('/api/track/access', (req, res) => {
    const clientIP = req.ip || req.connection.remoteAddress;
    const { url, title } = req.body;
    
    usageStats.uniqueUsers.add(clientIP);
    
    const details = `${title || 'Untitled'} - ${url || 'No URL'}`;
    addActivity(clientIP, 'SITE_ACCESS', details);
    
    res.json({ success: true, message: 'Tracked site access' });
});

// Track proxy usage
app.post('/api/track/proxy', (req, res) => {
    const clientIP = req.ip || req.connection.remoteAddress;
    const { url } = req.body;
    
    usageStats.uniqueUsers.add(clientIP);
    
    addActivity(clientIP, 'PROXY_USED', url || 'Unknown URL');
    
    res.json({ success: true, message: 'Tracked proxy usage' });
});

// ============================================
// STATS VIEWING ENDPOINT (Password protected)
// ============================================
app.get('/api/stats', (req, res) => {
    const authToken = req.headers['x-auth-token'] || req.query.password;
    
    if (authToken !== ADMIN_PASSWORD) {
        return res.status(401).json({ error: 'Unauthorized - Invalid password' });
    }
    
    const uptimeSeconds = Math.floor((Date.now() - usageStats.startTime) / 1000);
    const uptimeHours = Math.floor(uptimeSeconds / 3600);
    const uptimeMinutes = Math.floor((uptimeSeconds % 3600) / 60);
    
    res.json({
        portalOpens: usageStats.portalOpens,
        uniqueUsers: usageStats.uniqueUsers.size,
        totalSessions: usageStats.totalSessions,
        uptime: `${uptimeHours}h ${uptimeMinutes}m`,
        recentActivity: usageStats.userActivity.slice(0, 50),
        stats: {
            avgSessionsPerUser: usageStats.uniqueUsers.size > 0 
                ? (usageStats.totalSessions / usageStats.uniqueUsers.size).toFixed(1) 
                : 0
        }
    });
});

// ============================================
// ADMIN DASHBOARD (HTML)
// ============================================
app.get('/', (req, res) => {
    const uptime = process.uptime();
    const hours = Math.floor(uptime / 3600);
    const minutes = Math.floor((uptime % 3600) / 60);
    
    res.send(`<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Usage Tracking Service</title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: #f8f9fa;
            color: #212529;
            line-height: 1.6;
        }
        .header {
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
            padding: 2rem;
            text-align: center;
        }
        .header h1 { font-size: 2rem; margin-bottom: 0.5rem; }
        .header p { opacity: 0.9; }
        .container {
            max-width: 1000px;
            margin: 2rem auto;
            padding: 0 1rem;
        }
        .card {
            background: white;
            border-radius: 8px;
            padding: 2rem;
            margin-bottom: 1.5rem;
            box-shadow: 0 1px 3px rgba(0,0,0,0.1);
        }
        .card h2 {
            color: #667eea;
            margin-bottom: 1rem;
            font-size: 1.5rem;
        }
        .stats {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 1rem;
            margin: 1.5rem 0;
        }
        .stat {
            background: #f1f5f9;
            padding: 1.5rem;
            border-radius: 6px;
            text-align: center;
        }
        .stat-value {
            font-size: 2rem;
            font-weight: bold;
            color: #667eea;
            display: block;
        }
        .stat-label {
            color: #64748b;
            font-size: 0.875rem;
            margin-top: 0.5rem;
        }
        .info-box {
            background: #dbeafe;
            border-left: 4px solid #3b82f6;
            padding: 1rem;
            margin: 1rem 0;
            border-radius: 4px;
        }
        .code {
            background: #1e293b;
            color: #e2e8f0;
            padding: 1rem;
            border-radius: 6px;
            font-family: 'Courier New', monospace;
            font-size: 0.9rem;
            overflow-x: auto;
            margin: 0.5rem 0;
        }
        .footer {
            text-align: center;
            padding: 2rem;
            color: #64748b;
            font-size: 0.875rem;
        }
        .status-badge {
            display: inline-block;
            background: #10b981;
            color: white;
            padding: 0.25rem 0.75rem;
            border-radius: 1rem;
            font-size: 0.875rem;
            font-weight: 600;
        }
    </style>
</head>
<body>
    <div class="header">
        <h1>📊 Usage Tracking Service</h1>
        <p>Standalone analytics for your portal</p>
    </div>
    
    <div class="container">
        <div class="card">
            <h2>Service Status <span class="status-badge">Running</span></h2>
            
            <div class="stats">
                <div class="stat">
                    <span class="stat-value">${usageStats.portalOpens}</span>
                    <span class="stat-label">Portal Opens</span>
                </div>
                <div class="stat">
                    <span class="stat-value">${usageStats.uniqueUsers.size}</span>
                    <span class="stat-label">Unique Users</span>
                </div>
                <div class="stat">
                    <span class="stat-value">${usageStats.totalSessions}</span>
                    <span class="stat-label">Total Sessions</span>
                </div>
                <div class="stat">
                    <span class="stat-value">${hours}h ${minutes}m</span>
                    <span class="stat-label">Uptime</span>
                </div>
            </div>
        </div>

        <div class="card">
            <h2>How to Use This Service</h2>
            
            <div class="info-box">
                <strong>📡 This is your tracking server</strong><br>
                Your portal HTML sends tracking data here. Your proxy stays fast and separate!
            </div>
            
            <h3>Track Portal Opens:</h3>
            <div class="code">POST ${req.headers.host || 'your-stats-url'}/api/track/open</div>
            
            <h3>Track Site Access:</h3>
            <div class="code">POST ${req.headers.host || 'your-stats-url'}/api/track/access
Body: { "url": "https://example.com", "title": "Example Site" }</div>
            
            <h3>Track Proxy Usage:</h3>
            <div class="code">POST ${req.headers.host || 'your-stats-url'}/api/track/proxy
Body: { "url": "https://example.com" }</div>
            
            <h3>View Stats (Password Required):</h3>
            <div class="code">GET ${req.headers.host || 'your-stats-url'}/api/stats?password=YOUR_PASSWORD</div>
        </div>

        <div class="card">
            <h2>Admin Dashboard</h2>
            <p>To view detailed statistics with charts and activity logs, use the <strong>admin-stats-viewer.html</strong> file and enter your password.</p>
        </div>
    </div>

    <div class="footer">
        <p>Usage Tracking Service • Lightweight & Fast</p>
        <p>Separate from your proxy for optimal performance</p>
    </div>
</body>
</html>`);
});

// Health check
app.get('/health', (req, res) => {
    res.json({ status: 'healthy', uptime: process.uptime() });
});

// Error handling
app.use((err, req, res, next) => {
    console.error('Error:', err);
    res.status(500).json({ error: 'Internal error' });
});

// Graceful shutdown
process.on('SIGTERM', () => {
    console.log('Shutting down gracefully...');
    process.exit(0);
});

// Start
app.listen(PORT, () => {
    console.log(`📊 Usage Tracking Service Started!`);
    console.log(`🌐 Port: ${PORT}`);
    console.log(`🔐 Admin Password: ${ADMIN_PASSWORD}`);
    console.log(`✅ Ready to track usage`);
    console.log(`📡 Tracking endpoints: /api/track/open, /api/track/access, /api/track/proxy`);
    console.log(`📈 Stats endpoint: /api/stats?password=YOUR_PASSWORD`);
});
