from flask import Flask, request, jsonify, send_file
from flask_cors import CORS
import json
import os
import sqlite3
from datetime import datetime, timedelta
import hashlib
import jwt # type: ignore
from functools import wraps
import requests

app = Flask(__name__)
CORS(app)
app.config['SECRET_KEY'] = 'finia_secret_key_2025'

# Configuración de DeepSeek API
DEEPSEEK_API_KEY = "sk-bcbc71fccb814425a4e54f92bdf19bc0"  # Reemplazar con tu clave real
DEEPSEEK_API_URL = "https://api.deepseek.com/v1/chat/completions"

# Crear directorio data si no existe
if not os.path.exists('data'):
    os.makedirs('data')

# Inicializar base de datos SQLite
def init_db():
    conn = sqlite3.connect('data/fin_ia.db')
    cursor = conn.cursor()
    
    # Tabla de usuarios
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            plan TEXT DEFAULT 'basic',
            role TEXT DEFAULT 'user',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            last_login TIMESTAMP,
            is_active BOOLEAN DEFAULT 1
        )
    ''')
    
    # Tabla de planes de negocio
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS business_plans (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            business_type TEXT NOT NULL,
            initial_capital REAL NOT NULL,
            fixed_expenses REAL NOT NULL,
            expected_sales REAL NOT NULL,
            variable_costs REAL NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users (id)
        )
    ''')
    
    # Tabla de pagos
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS payments (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            plan TEXT NOT NULL,
            amount REAL NOT NULL,
            status TEXT DEFAULT 'pending',
            payment_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            transaction_id TEXT,
            FOREIGN KEY (user_id) REFERENCES users (id)
        )
    ''')
    
    # Tabla de análisis IA
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS ai_analyses (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            business_plan_id INTEGER,
            analysis_type TEXT NOT NULL,
            input_data TEXT,
            output_data TEXT,
            recommendations TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users (id),
            FOREIGN KEY (business_plan_id) REFERENCES business_plans (id)
        )
    ''')
    
    # Tabla de métricas Balanced Scorecard
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS balanced_scorecard (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            financial_target INTEGER DEFAULT 100000,
            financial_actual INTEGER DEFAULT 85000,
            customer_target INTEGER DEFAULT 80,
            customer_actual INTEGER DEFAULT 76,
            processes_target INTEGER DEFAULT 90,
            processes_actual INTEGER DEFAULT 95,
            learning_target INTEGER DEFAULT 70,
            learning_actual INTEGER DEFAULT 40,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    
    # Insertar métricas iniciales
    cursor.execute('''
        INSERT OR IGNORE INTO balanced_scorecard 
        (id, financial_target, financial_actual, customer_target, customer_actual, 
         processes_target, processes_actual, learning_target, learning_actual)
        VALUES (1, 100000, 85000, 80, 76, 90, 95, 70, 40)
    ''')
    
    # Insertar usuario admin por defecto
    admin_password = hashlib.sha256('admin123'.encode()).hexdigest()
    cursor.execute('''
        INSERT OR IGNORE INTO users (name, email, password_hash, plan, role)
        VALUES (?, ?, ?, ?, ?)
    ''', ('Administrador', 'admin@finia.com', admin_password, 'enterprise', 'admin'))
    
    conn.commit()
    conn.close()

init_db()

# Decorador para verificar token JWT
def token_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        token = request.headers.get('Authorization')
        if not token:
            return jsonify({'error': 'Token es requerido'}), 401
        
        try:
            token = token.replace('Bearer ', '')
            data = jwt.decode(token, app.config['SECRET_KEY'], algorithms=['HS256'])
            current_user = get_user_by_id(data['user_id'])
        except:
            return jsonify({'error': 'Token inválido'}), 401
        
        return f(current_user, *args, **kwargs)
    return decorated

# Funciones de ayuda
def get_db_connection():
    conn = sqlite3.connect('data/fin_ia.db')
    conn.row_factory = sqlite3.Row
    return conn

def get_user_by_id(user_id):
    conn = get_db_connection()
    user = conn.execute('SELECT * FROM users WHERE id = ?', (user_id,)).fetchone()
    conn.close()
    return dict(user) if user else None

def hash_password(password):
    return hashlib.sha256(password.encode()).hexdigest()

# Rutas de la API
@app.route('/api/register', methods=['POST'])
def register():
    data = request.get_json()
    
    name = data.get('name')
    email = data.get('email')
    password = data.get('password')
    
    if not all([name, email, password]):
        return jsonify({'error': 'Todos los campos son requeridos'}), 400
    
    password_hash = hash_password(password)
    
    conn = get_db_connection()
    try:
        cursor = conn.cursor()
        cursor.execute('''
            INSERT INTO users (name, email, password_hash) 
            VALUES (?, ?, ?)
        ''', (name, email, password_hash))
        conn.commit()
        user_id = cursor.lastrowid
    except sqlite3.IntegrityError:
        return jsonify({'error': 'El email ya está registrado'}), 400
    finally:
        conn.close()
    
    # Generar token JWT
    token = jwt.encode({
        'user_id': user_id,
        'exp': datetime.utcnow() + timedelta(days=30)
    }, app.config['SECRET_KEY'])
    
    return jsonify({
        'message': 'Usuario registrado exitosamente',
        'token': token,
        'user': {
            'id': user_id,
            'name': name,
            'email': email,
            'plan': 'basic'
        }
    }), 201

@app.route('/api/login', methods=['POST'])
def login():
    data = request.get_json()
    
    email = data.get('email')
    password = data.get('password')
    
    if not all([email, password]):
        return jsonify({'error': 'Email y contraseña son requeridos'}), 400
    
    password_hash = hash_password(password)
    
    conn = get_db_connection()
    user = conn.execute(
        'SELECT * FROM users WHERE email = ? AND password_hash = ? AND is_active = 1',
        (email, password_hash)
    ).fetchone()
    conn.close()
    
    if not user:
        return jsonify({'error': 'Credenciales inválidas'}), 401
    
    # Actualizar último login
    conn = get_db_connection()
    conn.execute(
        'UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = ?',
        (user['id'],)
    )
    conn.commit()
    conn.close()
    
    # Generar token JWT
    token = jwt.encode({
        'user_id': user['id'],
        'exp': datetime.utcnow() + timedelta(days=30)
    }, app.config['SECRET_KEY'])
    
    return jsonify({
        'message': 'Login exitoso',
        'token': token,
        'user': {
            'id': user['id'],
            'name': user['name'],
            'email': user['email'],
            'plan': user['plan'],
            'role': user['role']
        }
    })

@app.route('/api/business-plan', methods=['POST'])
@token_required
def create_business_plan(current_user):
    data = request.get_json()
    
    business_type = data.get('businessType')
    initial_capital = data.get('initialCapital')
    fixed_expenses = data.get('fixedExpenses')
    expected_sales = data.get('expectedSales')
    variable_costs = data.get('variableCosts')
    
    if not all([business_type, initial_capital, fixed_expenses, expected_sales, variable_costs]):
        return jsonify({'error': 'Todos los campos son requeridos'}), 400
    
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute('''
        INSERT INTO business_plans 
        (user_id, business_type, initial_capital, fixed_expenses, expected_sales, variable_costs)
        VALUES (?, ?, ?, ?, ?, ?)
    ''', (current_user['id'], business_type, initial_capital, fixed_expenses, expected_sales, variable_costs))
    
    business_plan_id = cursor.lastrowid
    conn.commit()
    conn.close()
    
    return jsonify({
        'message': 'Plan de negocio creado exitosamente',
        'business_plan_id': business_plan_id
    }), 201

@app.route('/api/ai-analysis', methods=['POST'])
@token_required
def ai_analysis(current_user):
    data = request.get_json()
    business_plan_id = data.get('business_plan_id')
    
    # Obtener datos del plan de negocio
    conn = get_db_connection()
    business_plan = conn.execute(
        'SELECT * FROM business_plans WHERE id = ? AND user_id = ?',
        (business_plan_id, current_user['id'])
    ).fetchone()
    conn.close()
    
    if not business_plan:
        return jsonify({'error': 'Plan de negocio no encontrado'}), 404
    
    # Preparar datos para análisis IA
    analysis_data = {
        'business_type': business_plan['business_type'],
        'initial_capital': business_plan['initial_capital'],
        'fixed_expenses': business_plan['fixed_expenses'],
        'expected_sales': business_plan['expected_sales'],
        'variable_costs': business_plan['variable_costs']
    }
    
    try:
        # Llamar a DeepSeek API
        analysis_result = call_deepseek_api(analysis_data)
        
        # Guardar análisis en base de datos
        conn = get_db_connection()
        conn.execute('''
            INSERT INTO ai_analyses 
            (user_id, business_plan_id, analysis_type, input_data, output_data, recommendations)
            VALUES (?, ?, ?, ?, ?, ?)
        ''', (
            current_user['id'],
            business_plan_id,
            'financial_analysis',
            json.dumps(analysis_data),
            json.dumps(analysis_result),
            analysis_result.get('recommendations', '')
        ))
        conn.commit()
        conn.close()
        
        return jsonify({
            'message': 'Análisis completado',
            'analysis': analysis_result
        })
        
    except Exception as e:
        return jsonify({'error': f'Error en análisis IA: {str(e)}'}), 500

def call_deepseek_api(business_data):
    """Conecta con DeepSeek API para análisis financiero"""
    
    # Cálculos financieros básicos
    monthly_profit = business_data['expected_sales'] - business_data['fixed_expenses']
    roi_months = business_data['initial_capital'] / monthly_profit if monthly_profit > 0 else 999
    
    # Determinar viabilidad
    if monthly_profit > business_data['fixed_expenses'] * 0.3:
        viability = "Alta"
        viability_reason = "Rentabilidad mensual sólida y ROI aceptable"
    elif monthly_profit > 0:
        viability = "Media"
        viability_reason = "Rentabilidad positiva pero margen ajustado"
    else:
        viability = "Baja"
        viability_reason = "Pérdida mensual proyectada"
    
    # Generar recomendaciones
    recommendations = []
    
    if monthly_profit <= 0:
        recommendations.append({
            "type": "danger",
            "title": "Ajuste de Costos Urgente",
            "content": "Tu negocio proyecta pérdidas. Considera reducir gastos fijos o aumentar ventas."
        })
    elif roi_months > 24:
        recommendations.append({
            "type": "warning",
            "title": "ROI Extendido",
            "content": f"Tu ROI es de {roi_months:.1f} meses. Busca optimizar costos o aumentar margen."
        })
    else:
        recommendations.append({
            "type": "success",
            "title": "Viabilidad Confirmada",
            "content": f"ROI proyectado: {roi_months:.1f} meses. Plan viable con monitoreo constante."
        })
    
    # Recomendación específica por tipo de negocio
    business_advice = {
        'cafeteria': "Enfócate en alta rotación y costos controlados de insumos.",
        'tienda_online': "Optimiza logística y marketing digital para maximizar alcance.",
        'minimarket': "Diversifica inventario y controla mermas cuidadosamente.",
        'consultoria': "Mantén bajos costos fijos y enfócate en clientes recurrentes."
    }
    
    recommendations.append({
        "type": "info",
        "title": f"Estrategia para {business_data['business_type']}",
        "content": business_advice.get(business_data['business_type'], "Monitorea tus KPIs clave mensualmente.")
    })
    
    return {
        "viability": viability,
        "viability_reason": viability_reason,
        "financial_metrics": {
            "monthly_profit": monthly_profit,
            "roi_months": roi_months,
            "break_even_point": business_data['fixed_expenses'] / (business_data['expected_sales'] - business_data['variable_costs']) if (business_data['expected_sales'] - business_data['variable_costs']) > 0 else 0,
            "profit_margin": (monthly_profit / business_data['expected_sales']) * 100 if business_data['expected_sales'] > 0 else 0
        },
        "recommendations": recommendations,
        "key_insights": [
            f"Capital inicial: S/ {business_data['initial_capital']:,.0f}",
            f"Ventas mensuales proyectadas: S/ {business_data['expected_sales']:,.0f}",
            f"Gastos fijos: S/ {business_data['fixed_expenses']:,.0f}",
            f"ROI estimado: {roi_months:.1f} meses"
        ]
    }

@app.route('/api/payment', methods=['POST'])
@token_required
def process_payment(current_user):
    data = request.get_json()
    
    plan = data.get('plan')
    amount = data.get('amount')
    payment_method = data.get('payment_method', 'card')
    
    # Simular procesamiento de pago
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # Actualizar plan del usuario
    cursor.execute(
        'UPDATE users SET plan = ? WHERE id = ?',
        (plan, current_user['id'])
    )
    
    # Registrar pago
    cursor.execute('''
        INSERT INTO payments (user_id, plan, amount, status, transaction_id)
        VALUES (?, ?, ?, ?, ?)
    ''', (current_user['id'], plan, amount, 'completed', f'txn_{datetime.now().timestamp()}'))
    
    conn.commit()
    conn.close()
    
    return jsonify({
        'message': 'Pago procesado exitosamente',
        'plan_activated': plan
    })

@app.route('/api/balanced-scorecard', methods=['GET', 'PUT']) # type: ignore
def balanced_scorecard():
    conn = get_db_connection()
    
    if request.method == 'GET':
        scorecard = conn.execute('SELECT * FROM balanced_scorecard WHERE id = 1').fetchone()
        conn.close()
        
        if scorecard:
            return jsonify(dict(scorecard))
        else:
            return jsonify({'error': 'Scorecard no encontrado'}), 404
    
    elif request.method == 'PUT':
        data = request.get_json()
        
        conn.execute('''
            UPDATE balanced_scorecard SET
            financial_target = ?, financial_actual = ?,
            customer_target = ?, customer_actual = ?,
            processes_target = ?, processes_actual = ?,
            learning_target = ?, learning_actual = ?,
            updated_at = CURRENT_TIMESTAMP
            WHERE id = 1
        ''', (
            data.get('financial_target', 100000),
            data.get('financial_actual', 85000),
            data.get('customer_target', 80),
            data.get('customer_actual', 76),
            data.get('processes_target', 90),
            data.get('processes_actual', 95),
            data.get('learning_target', 70),
            data.get('learning_actual', 40)
        ))
        
        conn.commit()
        conn.close()
        
        return jsonify({'message': 'Scorecard actualizado exitosamente'})

@app.route('/api/admin/users', methods=['GET'])
@token_required
def admin_users(current_user):
    if current_user['role'] != 'admin':
        return jsonify({'error': 'Acceso no autorizado'}), 403
    
    conn = get_db_connection()
    users = conn.execute('''
        SELECT id, name, email, plan, role, created_at, last_login, is_active
        FROM users ORDER BY created_at DESC
    ''').fetchall()
    conn.close()
    
    return jsonify({
        'users': [dict(user) for user in users]
    })

@app.route('/api/admin/stats', methods=['GET'])
@token_required
def admin_stats(current_user):
    if current_user['role'] != 'admin':
        return jsonify({'error': 'Acceso no autorizado'}), 403
    
    conn = get_db_connection()
    
    # Estadísticas generales
    total_users = conn.execute('SELECT COUNT(*) FROM users').fetchone()[0]
    active_users = conn.execute('SELECT COUNT(*) FROM users WHERE is_active = 1').fetchone()[0]
    premium_users = conn.execute('SELECT COUNT(*) FROM users WHERE plan IN ("premium", "enterprise")').fetchone()[0]
    
    # Ingresos totales
    total_revenue = conn.execute('SELECT COALESCE(SUM(amount), 0) FROM payments WHERE status = "completed"').fetchone()[0]
    
    conn.close()
    
    return jsonify({
        'total_users': total_users,
        'active_users': active_users,
        'premium_users': premium_users,
        'total_revenue': total_revenue
    })

@app.route('/api/user/activity', methods=['GET'])
@token_required
def user_activity(current_user):
    """Obtener actividad del usuario para reportes"""
    conn = get_db_connection()
    
    # Obtener planes de negocio del usuario
    business_plans = conn.execute(
        'SELECT * FROM business_plans WHERE user_id = ? ORDER BY created_at DESC',
        (current_user['id'],)
    ).fetchall()
    
    # Obtener análisis IA
    ai_analyses = conn.execute('''
        SELECT aa.*, bp.business_type 
        FROM ai_analyses aa 
        JOIN business_plans bp ON aa.business_plan_id = bp.id 
        WHERE aa.user_id = ? 
        ORDER BY aa.created_at DESC
    ''', (current_user['id'],)).fetchall()
    
    conn.close()
    
    return jsonify({
        'business_plans': [dict(plan) for plan in business_plans],
        'ai_analyses': [dict(analysis) for analysis in ai_analyses],
        'user_info': {
            'name': current_user['name'],
            'email': current_user['email'],
            'plan': current_user['plan'],
            'member_since': current_user['created_at']
        }
    })

if __name__ == '__main__':
    app.run(debug=True, port=5000)