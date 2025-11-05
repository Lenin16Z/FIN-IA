const express = require('express');
const mysql = require('mysql2');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = 5500;
const JWT_SECRET = 'finia_secret_key_2025';

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('.'));

// Configuración para MySQL LOCAL - Cambia según tu configuración
const db = mysql.createConnection({
    host: 'localhost', // O tu host de InfinityFree
    user: 'root', // Cambia por tu usuario
    password: '', // Cambia por tu contraseña
    database: 'finia_db', // Cambia por tu base de datos
    port: 3306
});

// Conectar a la base de datos
db.connect((err) => {
    if (err) {
        console.error('❌ Error conectando a MySQL:', err.message);
        console.log('🔧 Verifica que:');
        console.log('   1. MySQL esté instalado y corriendo');
        console.log('   2. Las credenciales sean correctas');
        console.log('   3. La base de datos exista');
        return;
    }
    console.log('✅ Conectado a MySQL');
    console.log('📊 Base de datos:', db.config.database);
});

// Middleware para verificar token JWT
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ message: 'Token requerido' });
    }

    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) {
            return res.status(403).json({ message: 'Token inválido' });
        }
        req.user = user;
        next();
    });
};

// RUTAS DE LA API

// Registrar nuevo usuario
app.post('/api/register', async (req, res) => {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
        return res.status(400).json({ success: false, message: 'Todos los campos son requeridos' });
    }

    if (password.length < 6) {
        return res.status(400).json({ success: false, message: 'La contraseña debe tener al menos 6 caracteres' });
    }

    try {
        // Verificar si el usuario ya existe
        const checkUserQuery = 'SELECT id FROM usuarios WHERE email = ?';
        db.query(checkUserQuery, [email], async (err, results) => {
            if (err) {
                console.error('Error en consulta:', err);
                return res.status(500).json({ success: false, message: 'Error del servidor' });
            }

            if (results.length > 0) {
                return res.status(400).json({ success: false, message: 'El usuario ya existe' });
            }

            // Hash de la contraseña
            const hashedPassword = await bcrypt.hash(password, 10);

            // Insertar nuevo usuario
            const insertUserQuery = 'INSERT INTO usuarios (nombre, email, password, rol) VALUES (?, ?, ?, "user")';
            db.query(insertUserQuery, [name, email, hashedPassword], (err, results) => {
                if (err) {
                    console.error('Error insertando usuario:', err);
                    return res.status(500).json({ success: false, message: 'Error creando usuario' });
                }

                // Generar token JWT
                const token = jwt.sign(
                    { 
                        userId: results.insertId, 
                        email: email,
                        role: 'user'
                    }, 
                    JWT_SECRET, 
                    { expiresIn: '24h' }
                );

                res.status(201).json({
                    success: true,
                    message: 'Usuario creado exitosamente',
                    token: token,
                    user: {
                        id: results.insertId,
                        name: name,
                        email: email,
                        role: 'user'
                    }
                });
                
                console.log(`✅ Nuevo usuario registrado: ${email}`);
            });
        });
    } catch (error) {
        console.error('Error en registro:', error);
        res.status(500).json({ success: false, message: 'Error del servidor' });
    }
});

// Iniciar sesión
app.post('/api/login', (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({ success: false, message: 'Email y contraseña son requeridos' });
    }

    const query = 'SELECT * FROM usuarios WHERE email = ?';
    db.query(query, [email], async (err, results) => {
        if (err) {
            console.error('Error en consulta:', err);
            return res.status(500).json({ success: false, message: 'Error del servidor' });
        }

        if (results.length === 0) {
            return res.status(400).json({ success: false, message: 'Usuario no encontrado' });
        }

        const user = results[0];

        // Verificar contraseña
        const validPassword = await bcrypt.compare(password, user.password);
        if (!validPassword) {
            return res.status(400).json({ success: false, message: 'Contraseña incorrecta' });
        }

        // Generar token JWT
        const token = jwt.sign(
            { 
                userId: user.id, 
                email: user.email,
                role: user.rol
            }, 
            JWT_SECRET, 
            { expiresIn: '24h' }
        );

        res.json({
            success: true,
            message: 'Login exitoso',
            token: token,
            user: {
                id: user.id,
                name: user.nombre,
                email: user.email,
                role: user.rol
            }
        });
        
        console.log(`✅ Usuario logueado: ${user.email} (${user.rol})`);
    });
});

// Verificar token
app.post('/api/verify-token', authenticateToken, (req, res) => {
    const query = 'SELECT id, nombre, email, rol FROM usuarios WHERE id = ?';
    db.query(query, [req.user.userId], (err, results) => {
        if (err || results.length === 0) {
            return res.status(404).json({ valid: false, message: 'Usuario no encontrado' });
        }

        const user = results[0];
        res.json({
            valid: true,
            user: {
                id: user.id,
                name: user.nombre,
                email: user.email,
                role: user.rol
            }
        });
    });
});

// Ruta de prueba
app.get('/api/test', (req, res) => {
    res.json({ 
        success: true,
        message: '✅ Servidor funcionando correctamente',
        database: 'MySQL',
        status: 'Conectado'
    });
});

// Ruta para verificar base de datos
app.get('/api/db-status', (req, res) => {
    db.query('SELECT 1 + 1 AS result', (err, results) => {
        if (err) {
            return res.status(500).json({ 
                success: false,
                status: '❌ Error de base de datos',
                error: err.message 
            });
        }
        res.json({ 
            success: true,
            status: '✅ Base de datos conectada correctamente',
            result: results[0].result 
        });
    });
});

// Ruta para servir archivos HTML
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

app.get('/login1.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'login1.html'));
});

// Iniciar servidor
app.listen(PORT, () => {
    console.log(`🚀 Servidor corriendo en http://localhost:${5500}`);
    console.log(`📊 API disponible en http://localhost:${5500}/api`);
    console.log('🔑 JWT Secret:', JWT_SECRET);
});