const express = require('express');
const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const bodyParser = require('body-parser');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;
const API_KEY = process.env.API_KEY || 'sua-chave-secreta';

app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

let clientReady = false;
let qrCodeData = null;

const client = new Client({
    authStrategy: new LocalAuth({
        dataPath: './whatsapp-session'
    }),
    puppeteer: {
        args: [
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--disable-dev-shm-usage',
            '--disable-accelerated-2d-canvas',
            '--no-first-run',
            '--no-zygote',
            '--single-process',
            '--disable-gpu'
        ],
        headless: true
    }
});

client.on('qr', (qr) => {
    console.log('QR Code recebido! Escaneie com seu WhatsApp:');
    qrcode.generate(qr, { small: true });
    qrCodeData = qr;
    clientReady = false;
});

client.on('ready', () => {
    console.log('✅ WhatsApp conectado e pronto!');
    clientReady = true;
    qrCodeData = null;
});

client.on('authenticated', () => {
    console.log('✅ Autenticado com sucesso!');
});

client.on('auth_failure', (msg) => {
    console.error('❌ Falha na autenticação:', msg);
    clientReady = false;
});

client.on('disconnected', (reason) => {
    console.log('⚠️ WhatsApp desconectado:', reason);
    clientReady = false;
});

console.log('🚀 Inicializando WhatsApp Web...');
client.initialize();

const authenticate = (req, res, next) => {
    const apiKey = req.headers['x-api-key'];
    
    if (!apiKey || apiKey !== API_KEY) {
        return res.status(401).json({
            success: false,
            message: 'Não autorizado: API Key inválida'
        });
    }
    
    next();
};

app.get('/', (req, res) => {
    if (clientReady) {
        res.send(`
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="UTF-8">
                <title>WhatsApp Notifier - Status</title>
                <style>
                    body {
                        font-family: Arial, sans-serif;
                        max-width: 600px;
                        margin: 50px auto;
                        padding: 20px;
                        background: #f5f5f5;
                    }
                    .status-box {
                        background: white;
                        padding: 30px;
                        border-radius: 10px;
                        box-shadow: 0 2px 10px rgba(0,0,0,0.1);
                        text-align: center;
                    }
                    .status-ok {
                        color: #28a745;
                        font-size: 24px;
                        font-weight: bold;
                    }
                </style>
            </head>
            <body>
                <div class="status-box">
                    <h1>✅ WhatsApp Conectado!</h1>
                    <p class="status-ok">Sistema operacional</p>
                    <p>O WhatsApp está conectado e pronto para enviar notificações.</p>
                </div>
            </body>
            </html>
        `);
    } else if (qrCodeData) {
        res.send(`
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="UTF-8">
                <title>WhatsApp Notifier - Conectar</title>
                <meta http-equiv="refresh" content="10">
                <style>
                    body {
                        font-family: Arial, sans-serif;
                        max-width: 600px;
                        margin: 50px auto;
                        padding: 20px;
                        background: #f5f5f5;
                    }
                    .qr-box {
                        background: white;
                        padding: 30px;
                        border-radius: 10px;
                        box-shadow: 0 2px 10px rgba(0,0,0,0.1);
                        text-align: center;
                    }
                    #qrcode {
                        margin: 20px auto;
                    }
                    .instructions {
                        margin-top: 20px;
                        text-align: left;
                        color: #666;
                    }
                </style>
                <script src="https://cdn.jsdelivr.net/npm/qrcode@1.5.3/build/qrcode.min.js"></script>
            </head>
            <body>
                <div class="qr-box">
                    <h1>📱 Conectar WhatsApp</h1>
                    <div id="qrcode"></div>
                    <div class="instructions">
                        <p><strong>Como conectar:</strong></p>
                        <ol>
                            <li>Abra o WhatsApp no seu celular</li>
                            <li>Toque em <strong>Mais opções</strong> ou <strong>Configurações</strong></li>
                            <li>Toque em <strong>Aparelhos conectados</strong></li>
                            <li>Toque em <strong>Conectar um aparelho</strong></li>
                            <li>Aponte seu celular para esta tela</li>
                        </ol>
                        <p><small>Esta página atualiza a cada 10 segundos.</small></p>
                    </div>
                </div>
                <script>
                    QRCode.toCanvas(document.getElementById('qrcode'), '${qrCodeData}', {
                        width: 256,
                        margin: 2
                    });
                </script>
            </body>
            </html>
        `);
    } else {
        res.send(`
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="UTF-8">
                <title>WhatsApp Notifier - Inicializando</title>
                <meta http-equiv="refresh" content="5">
                <style>
                    body {
                        font-family: Arial, sans-serif;
                        max-width: 600px;
                        margin: 50px auto;
                        padding: 20px;
                        background: #f5f5f5;
                        text-align: center;
                    }
                    .loading-box {
                        background: white;
                        padding: 30px;
                        border-radius: 10px;
                        box-shadow: 0 2px 10px rgba(0,0,0,0.1);
                    }
                </style>
            </head>
            <body>
                <div class="loading-box">
                    <h1>⏳ Inicializando...</h1>
                    <p>Aguarde enquanto o WhatsApp está sendo inicializado.</p>
                </div>
            </body>
            </html>
        `);
    }
});

app.get('/api/status', (req, res) => {
    res.json({
        success: true,
        status: clientReady ? 'connected' : 'disconnected',
        ready: clientReady,
        timestamp: new Date().toISOString()
    });
});

app.post('/api/send-message', authenticate, async (req, res) => {
    try {
        const { phone, message } = req.body;
        
        if (!phone || !message) {
            return res.status(400).json({
                success: false,
                message: 'Telefone e mensagem são obrigatórios'
            });
        }
        
        if (!clientReady) {
            return res.status(503).json({
                success: false,
                message: 'WhatsApp não está conectado. Escaneie o QR Code.'
            });
        }
        
        let phoneNumber = phone.replace(/\D/g, '');
        
        if (!phoneNumber.includes('@c.us')) {
            phoneNumber = phoneNumber + '@c.us';
        }
        
        console.log(`📤 Enviando mensagem para ${phoneNumber}`);
        await client.sendMessage(phoneNumber, message);
        
        console.log(`✅ Mensagem enviada com sucesso`);
        
        res.json({
            success: true,
            message: 'Mensagem enviada com sucesso',
            phone: phoneNumber,
            timestamp: new Date().toISOString()
        });
        
    } catch (error) {
        console.error('❌ Erro ao enviar mensagem:', error);
        res.status(500).json({
            success: false,
            message: 'Erro ao enviar mensagem',
            error: error.message
        });
    }
});

app.get('/health', (req, res) => {
    res.json({
        status: 'ok',
        uptime: process.uptime(),
        timestamp: new Date().toISOString()
    });
});

app.listen(PORT, () => {
    console.log(`🚀 Servidor rodando na porta ${PORT}`);
    console.log(`📱 Acesse http://localhost:${PORT} para ver o status`);
});
