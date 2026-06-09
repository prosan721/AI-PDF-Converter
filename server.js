import express from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import os from 'os';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

// Enable CORS and JSON body parser
app.use(cors());
app.use(express.json());

// Path to bucket storage on PC
const bucketDir = path.join(__dirname, 'bucket');
if (!fs.existsSync(bucketDir)) {
    fs.mkdirSync(bucketDir);
}

// Multer storage setup for incoming mobile files
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, bucketDir);
    },
    filename: (req, file, cb) => {
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const cleanName = file.originalname.replace(/[^a-zA-Z0-9_.-]/g, '_');
        cb(null, `${timestamp}-${cleanName}`);
    }
});

const upload = multer({ 
    storage,
    limits: { fileSize: 50 * 1024 * 1024 } // 50MB limit
});

// Serve frontend static production files
app.use(express.static(path.join(__dirname, 'dist')));

// ----------------------------------------------------
// API Endpoints
// ----------------------------------------------------

// 1. Passcode Authentication (Default: 2026)
app.post('/api/login', (req, res) => {
    const { passcode } = req.body;
    if (passcode === '2026') {
        res.json({ success: true, token: 'local_sync_auth_key_2026' });
    } else {
        res.status(401).json({ success: false, error: 'Incorrect Passcode. Hint: The year of this project.' });
    }
});

// 2. Upload Synced Document from Mobile
app.post('/api/upload-bucket', upload.single('file'), (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: 'No file received.' });
    }
    console.log(`[Sync Engine] Received document: ${req.file.filename} (${Math.round(req.file.size/1024)} KB)`);
    res.json({ success: true, filename: req.file.filename });
});

// 3. List Synced Documents (PC View)
app.get('/api/bucket-files', (req, res) => {
    fs.readdir(bucketDir, (err, files) => {
        if (err) {
            return res.status(500).json({ error: 'Failed to scan bucket.' });
        }
        
        const fileList = files.map(file => {
            const filePath = path.join(bucketDir, file);
            const stats = fs.statSync(filePath);
            return {
                name: file,
                size: stats.size,
                time: stats.mtime
            };
        });
        
        // Sort files: Latest first
        fileList.sort((a, b) => b.time - a.time);
        res.json(fileList);
    });
});

// 4. Download file from bucket
app.get('/api/bucket-files/download/:name', (req, res) => {
    const fileName = req.params.name;
    const filePath = path.join(bucketDir, fileName);
    
    // Safety check (prevent directory traversal attacks)
    const relative = path.relative(bucketDir, filePath);
    const isSafe = relative && !relative.startsWith('..') && !path.isAbsolute(relative);
    
    if (isSafe && fs.existsSync(filePath)) {
        res.download(filePath);
    } else {
        res.status(404).json({ error: 'File not found.' });
    }
});

// 4.1. View file from bucket inline
app.get('/api/bucket-files/view/:name', (req, res) => {
    const fileName = req.params.name;
    const filePath = path.join(bucketDir, fileName);
    
    const relative = path.relative(bucketDir, filePath);
    const isSafe = relative && !relative.startsWith('..') && !path.isAbsolute(relative);
    
    if (isSafe && fs.existsSync(filePath)) {
        res.sendFile(filePath);
    } else {
        res.status(404).json({ error: 'File not found.' });
    }
});

// 4.2. Get Server Info (IP & Port)
app.get('/api/server-info', (req, res) => {
    res.json({
        ip: getLocalIP(),
        port: PORT
    });
});

// 5. Delete file from bucket
app.delete('/api/bucket-files/:name', (req, res) => {
    const fileName = req.params.name;
    const filePath = path.join(bucketDir, fileName);
    
    const relative = path.relative(bucketDir, filePath);
    const isSafe = relative && !relative.startsWith('..') && !path.isAbsolute(relative);

    if (isSafe && fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
        console.log(`[Sync Engine] Deleted document: ${fileName}`);
        res.json({ success: true });
    } else {
        res.status(404).json({ error: 'File not found.' });
    }
});

// Fallback all unspecified routes to index.html (SPA routing)
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

// ----------------------------------------------------
// Network Resolution & Server Start
// ----------------------------------------------------
function getLocalIP() {
    const interfaces = os.networkInterfaces();
    for (const devName in interfaces) {
        const iface = interfaces[devName];
        for (let i = 0; i < iface.length; i++) {
            const alias = iface[i];
            if (alias.family === 'IPv4' && alias.address !== '127.0.0.1' && !alias.internal) {
                return alias.address;
            }
        }
    }
    return 'localhost';
}

// Express Error Handler for Multer / General errors
app.use((err, req, res, next) => {
    if (err instanceof multer.MulterError) {
        console.error(`[Server Error] Multer error: ${err.message}`);
        return res.status(400).json({ error: `File upload error: ${err.message}` });
    }
    console.error(`[Server Error] ${err.stack}`);
    res.status(500).json({ error: 'Internal Server Error' });
});

app.listen(PORT, '0.0.0.0', () => {
    const ip = getLocalIP();
    console.log('\n==================================================');
    console.log(`🚀 AI ScanMerge Sync Server is active!`);
    console.log(`💻 PC Access: http://localhost:${PORT}`);
    console.log(`📱 Mobile Access: http://${ip}:${PORT}`);
    console.log(`🔒 Passcode: 2026`);
    console.log('==================================================\n');
});
