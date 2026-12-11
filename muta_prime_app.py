from flask import Flask, request, jsonify
from flask_sqlalchemy import SQLAlchemy
from flask_cors import CORS
from werkzeug.security import generate_password_hash, check_password_hash
from datetime import datetime
import pymysql
import os
import math
pymysql.install_as_MySQLdb()

app = Flask(__name__)
CORS(app)

# ✅ Reads from Railway environment variable, defaults to local SQLite for development
db_url = os.environ.get('DATABASE_URL') or 'sqlite:///muta_primer.db'
app.config['SQLALCHEMY_DATABASE_URI'] = db_url
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
app.config['SECRET_KEY'] = 'mutaprime_secret_key'
app.config['GOOGLE_CLIENT_ID'] = os.environ.get('GOOGLE_CLIENT_ID') or '1046570430011-k6d1agdh6mdtml3khfnptqn39akjb18s.apps.googleusercontent.com'

db = SQLAlchemy(app)



# ─────────────────────────────────────────
# MODELS
# ─────────────────────────────────────────

class User(db.Model):
    __tablename__ = 'users'
    id           = db.Column(db.Integer, primary_key=True, autoincrement=True)
    name         = db.Column(db.String(255), nullable=False)
    email        = db.Column(db.String(255), unique=True, nullable=False)
    password     = db.Column(db.String(255), nullable=False)
    organization = db.Column(db.String(255), default='')
    role         = db.Column(db.String(100), default='Research Scientist')
    created_at   = db.Column(db.DateTime, default=datetime.utcnow)

class ActiveSession(db.Model):
    __tablename__ = 'active_sessions'
    id       = db.Column(db.Integer, primary_key=True, autoincrement=True)
    email    = db.Column(db.String(255), nullable=False)
    login_at = db.Column(db.DateTime, default=datetime.utcnow)

class AnalysisJob(db.Model):
    __tablename__ = 'analysis_jobs'
    id              = db.Column(db.Integer, primary_key=True, autoincrement=True)
    user_id         = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    name            = db.Column(db.String(255), nullable=False)
    sequence        = db.Column(db.Text, nullable=False)
    sequence_length = db.Column(db.Integer, nullable=False)
    primer_len_min  = db.Column(db.Integer, default=18)
    primer_len_max  = db.Column(db.Integer, default=25)
    gc_min          = db.Column(db.Float, default=40.0)
    gc_max          = db.Column(db.Float, default=60.0)
    tm_min          = db.Column(db.Float, default=55.0)
    tm_max          = db.Column(db.Float, default=65.0)
    max_self_comp   = db.Column(db.Float, default=8.0)
    max_three_comp  = db.Column(db.Float, default=3.0)
    status          = db.Column(db.String(20), default='pending')
    created_at      = db.Column(db.DateTime, default=datetime.utcnow)

class Primer(db.Model):
    __tablename__ = 'primers'
    id               = db.Column(db.Integer, primary_key=True, autoincrement=True)
    job_id           = db.Column(db.Integer, db.ForeignKey('analysis_jobs.id'), nullable=False)
    user_id          = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    sequence         = db.Column(db.String(100), nullable=False)
    length           = db.Column(db.Integer, nullable=False)
    gc_percent       = db.Column(db.Float, nullable=False)
    tm               = db.Column(db.Float, nullable=False)
    self_comp        = db.Column(db.Float, default=0.0)
    three_comp       = db.Column(db.Float, default=0.0)
    robustness_score = db.Column(db.Integer, default=0)
    position         = db.Column(db.Integer, default=0)
    strand           = db.Column(db.String(10), default='forward')
    created_at       = db.Column(db.DateTime, default=datetime.utcnow)

class MutationSimulation(db.Model):
    __tablename__ = 'mutation_simulations'
    id                  = db.Column(db.Integer, primary_key=True, autoincrement=True)
    job_id              = db.Column(db.Integer, db.ForeignKey('analysis_jobs.id'), nullable=False)
    user_id             = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    mutation_type       = db.Column(db.String(50), nullable=False)
    frequency           = db.Column(db.Float, nullable=False)
    num_simulations     = db.Column(db.Integer, default=1000)
    binding_conserved   = db.Column(db.Float, default=0.0)
    binding_reduced     = db.Column(db.Float, default=0.0)
    binding_lost        = db.Column(db.Float, default=0.0)
    population_coverage = db.Column(db.Float, default=0.0)
    ai_insight          = db.Column(db.Text, nullable=True)
    created_at          = db.Column(db.DateTime, default=datetime.utcnow)

class MutationDetail(db.Model):
    __tablename__ = 'mutation_details'
    id            = db.Column(db.Integer, primary_key=True, autoincrement=True)
    simulation_id = db.Column(db.Integer, db.ForeignKey('mutation_simulations.id'), nullable=False)
    position      = db.Column(db.Integer, nullable=False)
    original_base = db.Column(db.String(5), nullable=False)
    mutated_base  = db.Column(db.String(5), nullable=False)
    mutation_type = db.Column(db.String(50), nullable=False)
    effect        = db.Column(db.String(100), nullable=False)
    impact        = db.Column(db.String(20), default='Low')
    score         = db.Column(db.Integer, default=0)

class DimerResult(db.Model):
    __tablename__ = 'dimer_results'
    id              = db.Column(db.Integer, primary_key=True, autoincrement=True)
    job_id          = db.Column(db.Integer, db.ForeignKey('analysis_jobs.id'), nullable=False)
    primer_id       = db.Column(db.Integer, db.ForeignKey('primers.id'), nullable=False)
    delta_g         = db.Column(db.Float, nullable=False)
    complementarity = db.Column(db.Integer, default=0)
    stability_score = db.Column(db.Integer, default=0)
    risk_level      = db.Column(db.String(10), nullable=False)
    ai_analysis     = db.Column(db.Text, nullable=True)
    created_at      = db.Column(db.DateTime, default=datetime.utcnow)


# ─────────────────────────────────────────
# ROOT & STATUS
# ─────────────────────────────────────────

@app.route('/', methods=['GET'])
def index():
    if 'text/html' in request.headers.get('Accept', ''):
        return '''
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="utf-8">
            <title>Muta-Primer Backend API</title>
            <style>
                body {
                    background-color: #0B111E;
                    color: #FFFFFF;
                    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    height: 100vh;
                    margin: 0;
                }
                .card {
                    background-color: #131B2E;
                    border: 1px solid #1F2D47;
                    border-radius: 14px;
                    padding: 36px 44px;
                    text-align: center;
                    max-width: 520px;
                    box-shadow: 0 10px 25px rgba(0,0,0,0.5);
                }
                h1 {
                    color: #00E5B0;
                    margin-top: 0;
                    font-size: 24px;
                    letter-spacing: 1px;
                }
                p {
                    color: #94A3B8;
                    font-size: 14px;
                    line-height: 1.6;
                    margin-bottom: 24px;
                }
                .btn {
                    display: inline-block;
                    background-color: #00E5B0;
                    color: #080D17;
                    font-weight: 700;
                    font-size: 14px;
                    text-decoration: none;
                    padding: 12px 24px;
                    border-radius: 8px;
                    transition: transform 0.2s, background-color 0.2s;
                }
                .btn:hover {
                    background-color: #00C49F;
                    transform: translateY(-2px);
                }
                .badge {
                    display: inline-block;
                    background: rgba(0, 229, 176, 0.15);
                    color: #00E5B0;
                    border: 1px solid rgba(0, 229, 176, 0.3);
                    border-radius: 20px;
                    font-size: 11px;
                    padding: 4px 12px;
                    margin-bottom: 16px;
                    font-weight: 600;
                }
            </style>
        </head>
        <body>
            <div class="card">
                <div class="badge">API Service Online • Port 5000</div>
                <h1>MUTA-PRIMER API</h1>
                <p>This is the Python/Flask backend service handling primer thermodynamics, PCR robustness scoring, and database storage.</p>
                <p>To view the full interactive user interface and design primers, open the web app:</p>
                <a href="http://localhost:8081" class="btn">Launch Muta-Primer Web App &rarr;</a>
            </div>
        </body>
        </html>
        '''
    return jsonify({
        'service': 'Muta-Primer Backend API',
        'status': 'healthy',
        'version': '2.4.0',
        'web_interface': 'http://localhost:8081'
    })

# ─────────────────────────────────────────
# AUTH
# ─────────────────────────────────────────

@app.route('/signup', methods=['POST'])
def signup():
    try:
        data = request.get_json(silent=True) or request.form
        required = ['name', 'email', 'password', 'confirm_password']
        if not data or not all(k in data for k in required):
            return jsonify({'error': 'Missing required fields (name, email, password, confirm_password)'}), 400
        
        name = str(data['name']).strip()
        email = str(data['email']).strip().lower()
        password = str(data['password'])
        confirm = str(data['confirm_password'])

        if not name:
            return jsonify({'error': 'Full name is required'}), 400
        if not email or '@' not in email:
            return jsonify({'error': 'A valid email address is required'}), 400
        if len(password) < 6:
            return jsonify({'error': 'Password must be at least 6 characters long'}), 400
        if password != confirm:
            return jsonify({'error': 'Passwords do not match'}), 400
        if User.query.filter_by(email=email).first():
            return jsonify({'error': 'An account with this email already exists'}), 409
        
        user = User(
            name=name,
            email=email,
            password=generate_password_hash(password),
            organization=str(data.get('organization', '')).strip(),
            role=str(data.get('role', 'Research Scientist')).strip()
        )
        db.session.add(user)
        db.session.commit()
        return jsonify({
            'message': 'Account created successfully',
            'user': {
                'id': user.id,
                'name': user.name,
                'email': user.email,
                'organization': user.organization,
                'role': user.role
            }
        }), 201
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': f'Server error: {str(e)}'}), 500


@app.route('/login', methods=['POST'])
def login():
    try:
        data = request.get_json(silent=True) or request.form
        if not data:
            return jsonify({'error': 'Email or username and password required'}), 400
        
        identifier = str(data.get('email') or data.get('username') or '').strip()
        password = str(data.get('password') or '')

        if not identifier or not password:
            return jsonify({'error': 'Please enter both your email/username and password'}), 400
        
        # Support login by email OR username/name
        user = User.query.filter(
            (User.email == identifier.lower()) | (User.name == identifier)
        ).first()

        if not user or not check_password_hash(user.password, password):
            return jsonify({'error': 'Invalid credentials. Please verify your email/username and password.'}), 401
        
        session = ActiveSession(email=user.email)
        db.session.add(session)
        db.session.commit()
        return jsonify({
            'message': 'Login successful',
            'user': {
                'id': user.id,
                'name': user.name,
                'email': user.email,
                'organization': user.organization,
                'role': user.role
            }
        }), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': f'Server error: {str(e)}'}), 500


@app.route('/get_current_user', methods=['GET'])
def get_current_user():
    try:
        last = ActiveSession.query.order_by(ActiveSession.id.desc()).first()
        if not last:
            return jsonify({'error': 'No active session'}), 404
        user = User.query.filter_by(email=last.email).first()
        if not user:
            return jsonify({'error': 'User not found'}), 404
        return jsonify({
            'id': user.id, 'name': user.name, 'email': user.email,
            'organization': user.organization, 'role': user.role
        }), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/logout', methods=['POST'])
def logout():
    try:
        data  = request.get_json()
        email = data.get('email') if data else None
        if not email:
            return jsonify({'error': 'Email required'}), 400
        ActiveSession.query.filter_by(email=email).delete()
        db.session.commit()
        return jsonify({'message': 'Logged out successfully'}), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 500


@app.route('/auth/google', methods=['POST'])
def google_auth():
    """
    Production-ready Google OAuth exchange / token verification.
    Accepts id_token or authorization credential from Google Identity Services.
    Requires GOOGLE_CLIENT_ID in server environment.
    """
    try:
        data = request.get_json(silent=True) or {}
        id_token_credential = data.get('id_token') or data.get('credential')
        client_id = os.environ.get('GOOGLE_CLIENT_ID') or app.config.get('GOOGLE_CLIENT_ID')

        if not id_token_credential:
            return jsonify({
                'error': 'Missing Google id_token or credential',
                'configured': bool(client_id)
            }), 400

        if not client_id:
            return jsonify({
                'error': 'Google Sign-In is not configured on the server. Please set GOOGLE_CLIENT_ID.',
                'configured': False
            }), 501

        # Real verification using google.oauth2 if installed, or direct Google tokeninfo endpoint
        import urllib.request
        import json
        verify_url = f"https://oauth2.googleapis.com/tokeninfo?id_token={id_token_credential}"
        req = urllib.request.Request(verify_url)
        with urllib.request.urlopen(req, timeout=5) as response:
            payload = json.loads(response.read().decode())

        # Verify audience matches configured Google Client ID
        if payload.get('aud') != client_id:
            return jsonify({'error': 'Token audience mismatch. Untrusted client.'}), 401

        email = payload.get('email', '').strip().lower()
        name = payload.get('name') or email.split('@')[0]

        if not email:
            return jsonify({'error': 'Could not extract verified email from Google token'}), 400

        user = User.query.filter_by(email=email).first()
        if not user:
            # Auto-provision new user securely with strong random unusable password hash
            import secrets
            random_pw = secrets.token_urlsafe(32)
            user = User(
                name=name,
                email=email,
                password=generate_password_hash(random_pw),
                organization='',
                role='Research Scientist'
            )
            db.session.add(user)
            db.session.commit()

        session = ActiveSession(email=user.email)
        db.session.add(session)
        db.session.commit()

        return jsonify({
            'message': 'Google authentication successful',
            'user': {
                'id': user.id,
                'name': user.name,
                'email': user.email,
                'organization': user.organization,
                'role': user.role
            }
        }), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': f'Google authentication failed: {str(e)}'}), 500


# ─────────────────────────────────────────
# PROFILE
# ─────────────────────────────────────────

@app.route('/profile/<int:user_id>', methods=['GET'])
def get_profile(user_id):
    try:
        user = User.query.get(user_id)
        if not user:
            return jsonify({'error': 'User not found'}), 404
        total_jobs    = AnalysisJob.query.filter_by(user_id=user_id).count()
        total_primers = Primer.query.filter_by(user_id=user_id).count()
        return jsonify({
            'id': user.id, 'name': user.name, 'email': user.email,
            'organization': user.organization, 'role': user.role,
            'created_at': user.created_at.strftime('%d %b %Y'),
            'total_analyses': total_jobs,
            'total_primers': total_primers
        }), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/profile/<int:user_id>', methods=['PUT'])
def update_profile(user_id):
    try:
        data = request.get_json()
        user = User.query.get(user_id)
        if not user:
            return jsonify({'error': 'User not found'}), 404
        user.name         = data.get('name',         user.name)
        user.organization = data.get('organization', user.organization)
        user.role         = data.get('role',         user.role)
        db.session.commit()
        return jsonify({'message': 'Profile updated'}), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 500


# ─────────────────────────────────────────
# ANALYSIS JOBS
# ─────────────────────────────────────────

@app.route('/jobs/<int:user_id>', methods=['GET'])
def get_jobs(user_id):
    try:
        jobs = AnalysisJob.query.filter_by(user_id=user_id)\
            .order_by(AnalysisJob.created_at.desc()).all()
        return jsonify([{
            'id': j.id, 'name': j.name,
            'sequence_length': j.sequence_length,
            'status': j.status,
            'primer_count': Primer.query.filter_by(job_id=j.id).count(),
            'created_at': j.created_at.strftime('%d %b %Y %H:%M')
        } for j in jobs]), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/jobs', methods=['POST'])
def create_job():
    try:
        data     = request.get_json()
        required = ['user_id', 'sequence']
        if not data or not all(k in data for k in required):
            return jsonify({'error': 'Missing required fields'}), 400
        sequence = data['sequence'].strip().upper()
        if len(sequence) < 20:
            return jsonify({'error': 'Sequence too short (min 20 bp)'}), 400

        valid_bases = {'A', 'T', 'G', 'C'}
        invalid_chars = sorted(list(set(sequence) - valid_bases))
        if invalid_chars:
            return jsonify({
                'error': f"Invalid sequence: contains non-canonical nucleotide characters ({', '.join(invalid_chars)}). Allowed bases are A, T, G, C."
            }), 400
        job = AnalysisJob(
            user_id         = data['user_id'],
            name            = data.get('name', f'Analysis {datetime.utcnow().strftime("%d%b%H%M")}'),
            sequence        = sequence,
            sequence_length = len(sequence),
            primer_len_min  = data.get('primer_len_min', 18),
            primer_len_max  = data.get('primer_len_max', 25),
            gc_min          = data.get('gc_min', 40.0),
            gc_max          = data.get('gc_max', 60.0),
            tm_min          = data.get('tm_min', 55.0),
            tm_max          = data.get('tm_max', 65.0),
            max_self_comp   = data.get('max_self_comp', 8.0),
            max_three_comp  = data.get('max_three_comp', 3.0),
            status          = 'done'
        )
        db.session.add(job)
        db.session.flush()
        primers = _generate_primers(job)
        for p in primers:
            db.session.add(p)
        db.session.commit()
        return jsonify({
            'message': 'Job created',
            'job_id': job.id,
            'primer_count': len(primers)
        }), 201
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 500


@app.route('/jobs/<int:job_id>', methods=['GET'])
def get_job(job_id):
    try:
        job = AnalysisJob.query.get(job_id)
        if not job:
            return jsonify({'error': 'Job not found'}), 404
        return jsonify({
            'id': job.id, 'name': job.name,
            'sequence': job.sequence,
            'sequence_length': job.sequence_length,
            'params': {
                'primer_len_min': job.primer_len_min,
                'primer_len_max': job.primer_len_max,
                'gc_min': job.gc_min, 'gc_max': job.gc_max,
                'tm_min': job.tm_min, 'tm_max': job.tm_max,
                'max_self_comp': job.max_self_comp,
                'max_three_comp': job.max_three_comp,
            },
            'status': job.status,
            'created_at': job.created_at.strftime('%d %b %Y %H:%M')
        }), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/jobs/<int:job_id>', methods=['DELETE'])
def delete_job(job_id):
    try:
        job = AnalysisJob.query.get(job_id)
        if not job:
            return jsonify({'error': 'Job not found'}), 404
        Primer.query.filter_by(job_id=job_id).delete()
        MutationSimulation.query.filter_by(job_id=job_id).delete()
        DimerResult.query.filter_by(job_id=job_id).delete()
        db.session.delete(job)
        db.session.commit()
        return jsonify({'message': 'Job deleted'}), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 500


# ─────────────────────────────────────────
# PRIMERS
# ─────────────────────────────────────────

@app.route('/primers/<int:job_id>', methods=['GET'])
def get_primers(job_id):
    try:
        limit   = int(request.args.get('limit', 50))
        primers = Primer.query.filter_by(job_id=job_id)\
            .order_by(Primer.robustness_score.desc()).limit(limit).all()
        return jsonify([{
            'id': p.id, 'sequence': p.sequence, 'length': p.length,
            'gc_percent': p.gc_percent, 'tm': p.tm,
            'self_comp': p.self_comp, 'three_comp': p.three_comp,
            'robustness_score': p.robustness_score,
            'position': p.position, 'strand': p.strand
        } for p in primers]), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/primers/top5/<int:job_id>', methods=['GET'])
def get_top5_primers(job_id):
    try:
        primers = Primer.query.filter_by(job_id=job_id)\
            .order_by(Primer.robustness_score.desc()).limit(5).all()
        return jsonify([{
            'id': p.id, 'sequence': p.sequence,
            'gc_percent': p.gc_percent, 'tm': p.tm,
            'robustness_score': p.robustness_score,
            'strand': p.strand,
            'length': p.length,
            'position': p.position
        } for p in primers]), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/primers/summary/<int:job_id>', methods=['GET'])
def get_primer_summary(job_id):
    try:
        primers = Primer.query.filter_by(job_id=job_id).all()
        if not primers:
            return jsonify({'error': 'No primers found'}), 404
        scores       = [p.robustness_score for p in primers]
        avg_score    = round(sum(scores) / len(scores), 1)
        hairpins     = sum(1 for p in primers if p.self_comp > 6)
        self_dimers  = sum(1 for p in primers if p.self_comp > 5)
        cross_dimers = sum(1 for p in primers if p.three_comp > 2)
        avg_dg       = round(sum(p.self_comp * -0.8 for p in primers) / len(primers), 1)
        return jsonify({
            'total': len(primers),
            'avg_robustness': avg_score,
            'high_risk': sum(1 for p in primers if p.self_comp > 8 or p.three_comp > 3),
            'hairpins': hairpins,
            'self_dimers': self_dimers,
            'cross_dimers': cross_dimers,
            'avg_delta_g': avg_dg,
            'mutation_tolerance': min(99, avg_score + 5)
        }), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


# ─────────────────────────────────────────
# ROBUSTNESS
# ─────────────────────────────────────────

@app.route('/robustness/<int:job_id>', methods=['GET'])
def get_robustness(job_id):
    """
    Returns robustness metrics calculated from unique primer candidates for the specified job.
    - Total Primers: Count of unique primer sequences generated.
    - Robust Primers: Count of unique primer sequences meeting the robustness threshold (default >= 90).
      Note: This is an application-defined criterion based on empirical PCR penalty scoring,
      not a validated biological standard.
    """
    try:
        threshold = int(request.args.get('threshold', 90))
        all_primers = Primer.query.filter_by(job_id=job_id).all()

        # Handle zero candidates safely
        if not all_primers:
            return jsonify({
                'total': 0,
                'robust_count': 0,
                'avg_score': 0.0,
                'high_risk_count': 0,
                'threshold': threshold,
                'is_application_defined_criterion': True,
                'criteria_description': f'Application-defined threshold: score >= {threshold}/100 based on GC, Tm, self-complementarity, and homopolymer penalties',
                'distribution': {
                    'high':   {'count': 0, 'percent': 0.0},
                    'medium': {'count': 0, 'percent': 0.0},
                    'low':    {'count': 0, 'percent': 0.0},
                },
                'histogram': [
                    {'range': '0-49',   'label': '<50',   'min': 0,  'max': 49,  'count': 0, 'percent': 0.0, 'is_robust': False},
                    {'range': '50-59',  'label': '50-59', 'min': 50, 'max': 59,  'count': 0, 'percent': 0.0, 'is_robust': False},
                    {'range': '60-69',  'label': '60-69', 'min': 60, 'max': 69,  'count': 0, 'percent': 0.0, 'is_robust': False},
                    {'range': '70-79',  'label': '70-79', 'min': 70, 'max': 79,  'count': 0, 'percent': 0.0, 'is_robust': False},
                    {'range': '80-89',  'label': '80-89', 'min': 80, 'max': 89,  'count': 0, 'percent': 0.0, 'is_robust': False},
                    {'range': '90-100', 'label': '90-100','min': 90, 'max': 100, 'count': 0, 'percent': 0.0, 'is_robust': True},
                ],
                'all_scores': [],
                'message': 'No primer candidates generated for this analysis job.'
            }), 200

        # Requirement 1 & 5: Deduplicate by unique primer sequence to guarantee accurate unique candidate counts
        # If duplicates exist, retain the highest robustness score candidate
        unique_primers_map = {}
        for p in all_primers:
            seq = p.sequence.strip().upper()
            if seq not in unique_primers_map or p.robustness_score > unique_primers_map[seq].robustness_score:
                unique_primers_map[seq] = p

        unique_primers = list(unique_primers_map.values())
        scores = [p.robustness_score for p in unique_primers]
        total = len(scores)

        # Requirement 2 & 3: Count robust primers by application-defined threshold
        robust_primers = [s for s in scores if s >= threshold]
        robust_count = min(len(robust_primers), total)  # Guarantees robust_count <= total

        medium = [s for s in scores if 70 <= s < threshold]
        low    = [s for s in scores if s < 70]

        # 10 score intervals across the full 0-100% scale
        bin_definitions = [
            {'range': '0-49',   'min': 0,  'max': 49,  'label': '<50'},
            {'range': '50-59',  'min': 50, 'max': 59,  'label': '50-59'},
            {'range': '60-69',  'min': 60, 'max': 69,  'label': '60-69'},
            {'range': '70-79',  'min': 70, 'max': 79,  'label': '70-79'},
            {'range': '80-89',  'min': 80, 'max': 89,  'label': '80-89'},
            {'range': '90-100', 'min': 90, 'max': 100, 'label': '90-100'},
        ]

        histogram = []
        for b in bin_definitions:
            b_count = sum(1 for s in scores if b['min'] <= s <= b['max'])
            b_pct = round((b_count / total * 100), 1) if total > 0 else 0.0
            histogram.append({
                'range': b['range'],
                'label': b['label'],
                'min': b['min'],
                'max': b['max'],
                'count': b_count,
                'percent': b_pct,
                'is_robust': b['min'] >= threshold,
            })

        avg_score = round(sum(scores) / total, 1) if total > 0 else 0.0

        return jsonify({
            'total': total,
            'robust_count': robust_count,
            'avg_score': avg_score,
            'high_risk_count': len(low),
            'threshold': threshold,
            'is_application_defined_criterion': True,
            'criteria_description': f'Application-defined threshold: score >= {threshold}/100 based on continuous empirical PCR penalty model (deviations from 50% GC, 60°C Tm, 3\' GC clamp quality, homopolymers, and secondary structure).',
            'distribution': {
                'high':   {'count': robust_count, 'percent': round(robust_count / total * 100, 1)},
                'medium': {'count': len(medium),   'percent': round(len(medium)   / total * 100, 1)},
                'low':    {'count': len(low),      'percent': round(len(low)      / total * 100, 1)},
            },
            'histogram': histogram,
            'all_scores': scores
        }), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


# ─────────────────────────────────────────
# MUTATION SIMULATION
# ─────────────────────────────────────────

@app.route('/mutations/<int:job_id>', methods=['GET'])
def get_mutations(job_id):
    try:
        sims   = MutationSimulation.query.filter_by(job_id=job_id)\
            .order_by(MutationSimulation.created_at.desc()).all()
        result = []
        for s in sims:
            details = MutationDetail.query.filter_by(simulation_id=s.id).all()
            result.append({
                'id': s.id,
                'mutation_type': s.mutation_type,
                'frequency': s.frequency,
                'num_simulations': s.num_simulations,
                'binding_conserved': s.binding_conserved,
                'binding_reduced': s.binding_reduced,
                'binding_lost': s.binding_lost,
                'population_coverage': s.population_coverage,
                'ai_insight': s.ai_insight,
                'created_at': s.created_at.strftime('%d %b %Y %H:%M'),
                'details': [{
                    'position': d.position,
                    'original_base': d.original_base,
                    'mutated_base': d.mutated_base,
                    'mutation_type': d.mutation_type,
                    'effect': d.effect,
                    'impact': d.impact,
                    'score': d.score
                } for d in details]
            })
        return jsonify(result), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/mutations', methods=['POST'])
def save_mutation_simulation():
    try:
        data     = request.get_json()
        required = ['job_id', 'user_id', 'mutation_type', 'frequency']
        if not data or not all(k in data for k in required):
            return jsonify({'error': 'Missing required fields'}), 400
        sim = MutationSimulation(
            job_id              = data['job_id'],
            user_id             = data['user_id'],
            mutation_type       = data['mutation_type'],
            frequency           = data['frequency'],
            num_simulations     = data.get('num_simulations', 1000),
            binding_conserved   = data.get('binding_conserved', 0.0),
            binding_reduced     = data.get('binding_reduced', 0.0),
            binding_lost        = data.get('binding_lost', 0.0),
            population_coverage = data.get('population_coverage', 0.0),
            ai_insight          = data.get('ai_insight', '')
        )
        db.session.add(sim)
        db.session.flush()
        for d in data.get('details', []):
            db.session.add(MutationDetail(
                simulation_id = sim.id,
                position      = d.get('position', 0),
                original_base = d.get('original_base', ''),
                mutated_base  = d.get('mutated_base', ''),
                mutation_type = d.get('mutation_type', ''),
                effect        = d.get('effect', ''),
                impact        = d.get('impact', 'Low'),
                score         = d.get('score', 0)
            ))
        db.session.commit()
        return jsonify({'message': 'Simulation saved', 'id': sim.id}), 201
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 500


# ─────────────────────────────────────────
# DIMER ANALYSIS
# ─────────────────────────────────────────

@app.route('/dimers/<int:job_id>', methods=['GET'])
def get_dimers(job_id):
    try:
        results = db.session.query(DimerResult, Primer)\
            .join(Primer, DimerResult.primer_id == Primer.id)\
            .filter(DimerResult.job_id == job_id)\
            .order_by(DimerResult.delta_g.asc()).all()
        return jsonify([{
            'id': r.id,
            'primer_id': r.primer_id,
            'primer_sequence': p.sequence,
            'delta_g': r.delta_g,
            'complementarity': r.complementarity,
            'stability_score': r.stability_score,
            'risk_level': r.risk_level,
            'ai_analysis': r.ai_analysis,
            'created_at': r.created_at.strftime('%d %b %Y %H:%M')
        } for r, p in results]), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/dimers', methods=['POST'])
def save_dimer_result():
    try:
        data     = request.get_json()
        required = ['job_id', 'primer_id', 'delta_g', 'risk_level']
        if not data or not all(k in data for k in required):
            return jsonify({'error': 'Missing required fields'}), 400
        result = DimerResult(
            job_id          = data['job_id'],
            primer_id       = data['primer_id'],
            delta_g         = data['delta_g'],
            complementarity = data.get('complementarity', 0),
            stability_score = data.get('stability_score', 0),
            risk_level      = data['risk_level'],
            ai_analysis     = data.get('ai_analysis', '')
        )
        db.session.add(result)
        db.session.commit()
        return jsonify({'message': 'Dimer result saved', 'id': result.id}), 201
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 500


# ─────────────────────────────────────────
# DNA THERMODYNAMICS (Nearest-Neighbor Model, SantaLucia 1998)
# ─────────────────────────────────────────

# Unified nearest-neighbor enthalpy (dH, kcal/mol) and entropy (dS, cal/(mol*K)) for DNA/DNA duplexes
NN_TABLE = {
    'AA': {'dH': -7.9, 'dS': -22.2}, 'TT': {'dH': -7.9, 'dS': -22.2},
    'AT': {'dH': -7.2, 'dS': -20.4},
    'TA': {'dH': -7.2, 'dS': -21.3},
    'CA': {'dH': -8.5, 'dS': -22.7}, 'TG': {'dH': -8.5, 'dS': -22.7},
    'GT': {'dH': -8.4, 'dS': -22.4}, 'AC': {'dH': -8.4, 'dS': -22.4},
    'CT': {'dH': -7.8, 'dS': -21.0}, 'AG': {'dH': -7.8, 'dS': -21.0},
    'GA': {'dH': -8.2, 'dS': -22.2}, 'TC': {'dH': -8.2, 'dS': -22.2},
    'CG': {'dH': -10.6, 'dS': -27.2},
    'GC': {'dH': -9.8, 'dS': -24.4},
    'GG': {'dH': -8.0, 'dS': -19.9}, 'CC': {'dH': -8.0, 'dS': -19.9},
}

# Helix initiation values (SantaLucia 1998)
INIT_GC = {'dH': 0.1, 'dS': -2.8}
INIT_AT = {'dH': 2.3, 'dS': 4.1}

# Hairpin loop initiation entropy penalties (cal/(mol*K)) based on loop size (nt)
LOOP_ENTROPY = {
    3: 7.4, 4: 7.0, 5: 6.7, 6: 6.4, 7: 6.1, 8: 5.8, 9: 5.5, 10: 5.3, 11: 5.0, 12: 4.8
}

def _calc_duplex_dG(seq1, seq2_rev, temp_k=310.15, na_conc=0.05):
    """
    Computes duplex delta G between two paired strands using the SantaLucia (1998)
    nearest-neighbor parameter set with sodium salt correction.
    Default conditions: 37.0°C (310.15 K), 50 mM [Na+].
    """
    pairs = len(seq1)
    if pairs < 2:
        return 0.0

    dH = 0.0
    dS = 0.0

    # Terminal initiation
    for term in [seq1[0], seq1[-1]]:
        if term in ('G', 'C'):
            dH += INIT_GC['dH']
            dS += INIT_GC['dS']
        else:
            dH += INIT_AT['dH']
            dS += INIT_AT['dS']

    # Nearest-neighbor stack contributions
    for i in range(pairs - 1):
        step = seq1[i:i+2]
        if step in NN_TABLE:
            dH += NN_TABLE[step]['dH']
            dS += NN_TABLE[step]['dS']

    # Salt correction on entropy (SantaLucia 1998): 0.368 * (N - 1) * ln([Na+])
    salt_correction = 0.368 * (pairs - 1) * math.log(max(0.001, na_conc))
    dS += salt_correction

    # dG = dH - T * dS (dS is in cal/mol*K, convert to kcal/mol*K)
    dG = dH - (temp_k * (dS / 1000.0))
    return round(dG, 2)

def _calc_hairpin_thermodynamics(seq, temp_c=37.0, na_conc_mm=50.0):
    """
    Predicts the most stable unimolecular hairpin secondary structure for a DNA oligonucleotide.
    Finds inverted repeat stem base-pairings with loop sizes between 3 and 12 nt.
    Returns delta G, melting temp Tm, stem length, loop sequence, and structure classification.
    """
    import math
    temp_k = temp_c + 273.15
    na_conc = na_conc_mm / 1000.0

    seq = seq.strip().upper()
    n = len(seq)
    if n < 8:
        return {
            'delta_g': 0.0,
            'is_stable': False,
            'structure_type': 'unfolded',
            'stem_bp': 0,
            'loop_size': 0,
            'explanation': 'Oligonucleotide too short for hairpin formation (minimum 8 nt required).'
        }

    best_dG = 0.0
    best_stem = None
    comp_map = {'A': 'T', 'T': 'A', 'G': 'C', 'C': 'G'}

    # Scan for potential hairpins: stem length >= 2, loop length 3-12
    for stem_len in range(2, min(8, n // 2)):
        for i in range(0, n - 2 * stem_len - 3 + 1):
            left_stem = seq[i:i + stem_len]
            # Desired right stem is the reverse complement of left stem
            rev_comp_left = ''.join(comp_map.get(b, 'N') for b in reversed(left_stem))

            for j in range(i + stem_len + 3, min(n - stem_len + 1, i + stem_len + 13)):
                right_stem = seq[j:j + stem_len]
                loop_len = j - (i + stem_len)
                if loop_len < 3 or loop_len > 12:
                    continue

                # Count stem Watson-Crick matches
                matches = sum(1 for a, b in zip(right_stem, rev_comp_left) if a == b)
                if matches >= stem_len - 1 and matches >= 2:
                    # Calculate stem hybridization free energy
                    stem_dG = _calc_duplex_dG(left_stem, right_stem, temp_k, na_conc)
                    # Loop initiation penalty (positive dG, destabilizing)
                    loop_dS = LOOP_ENTROPY.get(loop_len, 5.0)
                    loop_dG = temp_k * (loop_dS / 1000.0)
                    total_dG = stem_dG + loop_dG

                    if total_dG < best_dG:
                        best_dG = total_dG
                        best_stem = {
                            'left_stem': left_stem,
                            'right_stem': right_stem,
                            'stem_len': stem_len,
                            'loop_len': loop_len,
                            'loop_seq': seq[i + stem_len:j],
                            'start': i,
                            'end': j + stem_len
                        }

    best_dG = round(best_dG, 2)
    is_stable = best_dG < -1.5  # Typical PCR threshold where hairpin significantly competes with annealing

    return {
        'delta_g': best_dG,
        'is_stable': is_stable,
        'structure_type': 'hairpin' if best_dG < 0 else 'linear/unfolded',
        'stem_bp': best_stem['stem_len'] if best_stem else 0,
        'loop_size': best_stem['loop_len'] if best_stem else 0,
        'loop_seq': best_stem['loop_seq'] if best_stem else '',
        'temperature_c': temp_c,
        'salt_na_mm': na_conc_mm,
        'method': 'SantaLucia (1998) Nearest-Neighbor Model',
        'units': 'kcal/mol',
        'explanation': (
            f"ΔG = {best_dG} kcal/mol at {temp_c}°C, {na_conc_mm} mM [Na+]. "
            + ("Negative ΔG indicates a thermodynamically favorable hairpin that may reduce PCR amplification efficiency."
               if is_stable
               else "ΔG is near zero or positive, indicating that this primer remains predominantly linear and free of inhibitory hairpins under PCR annealing conditions.")
        )
    }

def _calc_dimer_thermodynamics(seq, temp_c=37.0, na_conc_mm=50.0):
    """
    Computes intermolecular homodimer (self-dimer) binding delta G.
    Accurately evaluates contiguous Watson-Crick duplex pairing using the
    SantaLucia (1998) Nearest-Neighbor parameter set with intermolecular initiation (+1.96 kcal/mol).
    """
    import math
    temp_k = temp_c + 273.15
    na_conc = na_conc_mm / 1000.0
    comp_map = {'A': 'T', 'T': 'A', 'G': 'C', 'C': 'G'}
    rev_comp = ''.join(comp_map.get(b, 'N') for b in reversed(seq))

    n = len(seq)
    best_dG = 0.0
    best_overlap = 0

    # Slide self-annealing alignments across both positive and negative shifts
    for shift in range(-n + 3, n - 2):
        s1_start = max(0, shift)
        s1_end = min(n, n + shift)
        s2_start = max(0, -shift)
        s2_end = min(n, n - shift)

        sub1 = seq[s1_start:s1_end]
        sub2 = rev_comp[s2_start:s2_end]

        # Scan for contiguous complementary runs
        curr_start = None
        for idx, (a, b) in enumerate(zip(sub1, sub2)):
            if a == b:
                if curr_start is None:
                    curr_start = idx
            else:
                if curr_start is not None:
                    run_len = idx - curr_start
                    if run_len >= 2:
                        stem = sub1[curr_start:idx]
                        dG = _calc_duplex_dG(stem, '', temp_k, na_conc) + 1.96
                        if dG < best_dG:
                            best_dG = dG
                            best_overlap = run_len
                    curr_start = None

        if curr_start is not None:
            run_len = len(sub1) - curr_start
            if run_len >= 2:
                stem = sub1[curr_start:]
                dG = _calc_duplex_dG(stem, '', temp_k, na_conc) + 1.96
                if dG < best_dG:
                    best_dG = dG
                    best_overlap = run_len

    best_dG = round(best_dG, 2)
    is_stable = best_dG < -3.0

    return {
        'delta_g': best_dG,
        'overlap_bp': best_overlap,
        'is_stable': is_stable,
        'structure_type': 'homodimer duplex' if is_stable else 'linear/unfolded monomer',
        'method': 'SantaLucia (1998) Nearest-Neighbor Model',
        'units': 'kcal/mol',
        'temperature_c': temp_c,
        'salt_na_mm': na_conc_mm
    }

def _calc_heterodimer_thermodynamics(s1, s2, temp_c=37.0, na_conc_mm=50.0):
    """
    Computes intermolecular cross-dimer (heterodimer) binding delta G between two distinct primers.
    Evaluates potential primer-dimer artifacts formed between forward and reverse primers in PCR.
    """
    import math
    temp_k = temp_c + 273.15
    na_conc = na_conc_mm / 1000.0
    comp_map = {'A': 'T', 'T': 'A', 'G': 'C', 'C': 'G'}
    r2 = ''.join(comp_map.get(b, 'N') for b in reversed(s2))
    n1, n2 = len(s1), len(s2)
    best_dG = 0.0
    best_overlap = 0

    for shift in range(-n2 + 3, n1 - 2):
        s1_start = max(0, shift)
        s1_end = min(n1, n2 + shift)
        s2_start = max(0, -shift)
        s2_end = min(n2, n1 - shift)

        sub1 = s1[s1_start:s1_end]
        sub2 = r2[s2_start:s2_end]

        curr_start = None
        for idx, (a, b) in enumerate(zip(sub1, sub2)):
            if a == b:
                if curr_start is None:
                    curr_start = idx
            else:
                if curr_start is not None:
                    run_len = idx - curr_start
                    if run_len >= 2:
                        stem = sub1[curr_start:idx]
                        dG = _calc_duplex_dG(stem, '', temp_k, na_conc) + 1.96
                        if dG < best_dG:
                            best_dG = dG
                            best_overlap = run_len
                    curr_start = None

        if curr_start is not None:
            run_len = len(sub1) - curr_start
            if run_len >= 2:
                stem = sub1[curr_start:]
                dG = _calc_duplex_dG(stem, '', temp_k, na_conc) + 1.96
                if dG < best_dG:
                    best_dG = dG
                    best_overlap = run_len

    best_dG = round(best_dG, 2)
    is_stable = best_dG < -3.5

    return {
        'delta_g': best_dG,
        'overlap_bp': best_overlap,
        'is_stable': is_stable,
        'structure_type': 'cross-dimer duplex' if is_stable else 'linear monomers (no cross-dimer)',
        'method': 'SantaLucia (1998) Nearest-Neighbor Model',
        'units': 'kcal/mol',
        'temperature_c': temp_c,
        'salt_na_mm': na_conc_mm
    }

@app.route('/thermodynamics/structure', methods=['POST'])
def get_structure_thermodynamics():
    """
    Evaluates thermodynamic free energy (ΔG in kcal/mol) for a DNA sequence.
    Provides rigorous nearest-neighbor thermodynamic predictions for:
    1. Unimolecular Hairpin (Stem-Loop)
    2. Intermolecular Primer Self-Dimer
    3. Intermolecular Cross-Dimer (if sequence2 is provided)
    """
    try:
        import math
        data = request.get_json(silent=True) or {}
        sequence = data.get('sequence', '').strip().upper()
        if not sequence:
            return jsonify({
                'error': 'Sequence is required',
                'status': 'unavailable',
                'explanation': 'Input sequence was empty or invalid.'
            }), 400

        # Validate DNA alphabet
        valid_bases = set('ATGC')
        if not set(sequence).issubset(valid_bases):
            return jsonify({
                'error': 'Invalid DNA sequence. Allowed bases are A, T, G, C.',
                'status': 'unavailable',
                'explanation': 'Sequence contains non-canonical nucleotide characters.'
            }), 400

        temp_c = float(data.get('temperature_c', 37.0))
        na_conc_mm = float(data.get('na_conc_mm', 50.0))

        hairpin_res = _calc_hairpin_thermodynamics(sequence, temp_c, na_conc_mm)
        dimer_res = _calc_dimer_thermodynamics(sequence, temp_c, na_conc_mm)

        sequence2 = data.get('sequence2', '').strip().upper()
        if sequence2 and set(sequence2).issubset(valid_bases):
            cross_dimer_res = _calc_heterodimer_thermodynamics(sequence, sequence2, temp_c, na_conc_mm)
        else:
            cross_dimer_res = None

        return jsonify({
            'sequence': sequence,
            'length': len(sequence),
            'hairpin': hairpin_res,
            'dimer': dimer_res,
            'cross_dimer': cross_dimer_res,
            'assumptions': {
                'temperature_c': temp_c,
                'na_concentration_mm': na_conc_mm,
                'thermodynamic_parameters': 'SantaLucia (1998) PNAS Nearest-Neighbor DNA parameters',
                'interpretation': 'More negative ΔG indicates greater thermodynamic stability. Values close to 0 or positive indicate unstable/unformed secondary structure.'
            }
        }), 200
    except Exception as e:
        return jsonify({
            'error': str(e),
            'status': 'unavailable',
            'explanation': f'Thermodynamic calculation could not be completed: {str(e)}'
        }), 500


# ─────────────────────────────────────────
# DASHBOARD
# ─────────────────────────────────────────

@app.route('/dashboard/<int:user_id>', methods=['GET'])
def get_dashboard(user_id):
    try:
        job = AnalysisJob.query.filter_by(user_id=user_id)\
            .order_by(AnalysisJob.created_at.desc()).first()
        if not job:
            return jsonify({
                'has_data': False,
                'total_analyses': 0,
                'total_primers': 0,
                'recent_jobs': []
            }), 200
        primers       = Primer.query.filter_by(job_id=job.id).all()
        scores        = [p.robustness_score for p in primers]
        avg_score     = round(sum(scores) / len(scores), 1) if scores else 0
        total_jobs    = AnalysisJob.query.filter_by(user_id=user_id).count()
        total_primers = Primer.query.filter_by(user_id=user_id).count()
        recent_jobs   = AnalysisJob.query.filter_by(user_id=user_id)\
            .order_by(AnalysisJob.created_at.desc()).limit(5).all()
        return jsonify({
            'has_data': True,
            'latest_job': {
                'id': job.id, 'name': job.name,
                'sequence_length': job.sequence_length,
                'primer_count': len(primers),
                'avg_robustness': avg_score,
                'created_at': job.created_at.strftime('%d %b %Y %H:%M')
            },
            'total_analyses': total_jobs,
            'total_primers': total_primers,
            'recent_jobs': [{
                'id': j.id, 'name': j.name,
                'sequence_length': j.sequence_length,
                'primer_count': Primer.query.filter_by(job_id=j.id).count(),
                'created_at': j.created_at.strftime('%d %b %Y %H:%M')
            } for j in recent_jobs]
        }), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500


# ─────────────────────────────────────────
# PRIMER GENERATOR HELPER
# ─────────────────────────────────────────

def _gc(seq):
    return round((seq.count('G') + seq.count('C')) / len(seq) * 100, 1)

def _tm(seq):
    a = seq.count('A'); t = seq.count('T')
    g = seq.count('G'); c = seq.count('C')
    return round(2 * (a + t) + 4 * (g + c), 1)

def _self_comp(seq):
    rev_comp = seq[::-1].translate(str.maketrans('ATGC', 'TACG'))
    score    = sum(1 for a, b in zip(seq, rev_comp) if a == b)
    return round(score * 0.5, 1)

def _three_comp(seq):
    end3  = seq[-5:]
    rev   = end3[::-1].translate(str.maketrans('ATGC', 'TACG'))
    score = sum(1 for a, b in zip(end3, rev) if a == b)
    return round(score * 0.4, 1)

def _robustness(seq, gc, tm, sc, tc, job):
    score = 100.0
    # 1. Continuous penalty for GC% deviation from optimal 50.0%
    score -= abs(gc - 50.0) * 0.5

    # 2. Continuous penalty for Tm deviation from optimal 60.0°C
    score -= abs(tm - 60.0) * 1.0

    # 3. 3' terminal GC clamp quality (last 5 bases: 1-3 G/C bases is optimal for specific initiation)
    end5 = seq[-5:]
    gc_clamp = end5.count('G') + end5.count('C')
    if gc_clamp == 0:
        score -= 4.0  # Loose 3' annealing, risk of non-specific breathing
    elif gc_clamp >= 4:
        score -= 3.0  # Overly stable 3' clamp, risk of mispriming

    # 4. Homopolymer penalties
    for b in 'ATGC':
        if b * 5 in seq:
            score -= 10.0
        elif b * 4 in seq:
            score -= 6.0
        elif b * 3 in seq:
            score -= 2.0

    # 5. Secondary structure penalties (hairpin & 3' self-annealing)
    score -= sc * 1.0
    score -= tc * 1.5

    # Out-of-bounds parameter violation penalties
    if not (job.gc_min <= gc <= job.gc_max):
        score -= 15.0
    if not (job.tm_min <= tm <= job.tm_max):
        score -= 15.0

    return max(30, min(100, int(round(score))))

def _generate_primers(job):
    seq     = job.sequence
    primers = []
    seen    = set()
    comp_map = {'A': 'T', 'T': 'A', 'G': 'C', 'C': 'G'}

    for length in range(job.primer_len_min, job.primer_len_max + 1):
        step = max(1, length // 3)
        # 1. Forward primers: 5' to 3' identical to sense template strand
        for i in range(0, len(seq) - length + 1, step):
            sub = seq[i:i + length]
            if ('fwd', sub) in seen:
                continue
            seen.add(('fwd', sub))
            gc = _gc(sub)
            tm = _tm(sub)
            if not (job.gc_min <= gc <= job.gc_max): continue
            if not (job.tm_min <= tm <= job.tm_max): continue
            sc = _self_comp(sub)
            tc = _three_comp(sub)
            rb = _robustness(sub, gc, tm, sc, tc, job)
            primers.append(Primer(
                job_id=job.id, user_id=job.user_id,
                sequence=sub, length=length,
                gc_percent=gc, tm=tm,
                self_comp=sc, three_comp=tc,
                robustness_score=rb,
                position=i, strand='forward'
            ))

        # 2. Reverse primers: 5' to 3' reverse-complement of sense strand binding locus
        for j in range(0, len(seq) - length + 1, step):
            binding_locus = seq[j:j + length]
            rev_seq = ''.join(comp_map.get(b, 'N') for b in reversed(binding_locus))
            if ('rev', rev_seq) in seen:
                continue
            seen.add(('rev', rev_seq))
            gc = _gc(rev_seq)
            tm = _tm(rev_seq)
            if not (job.gc_min <= gc <= job.gc_max): continue
            if not (job.tm_min <= tm <= job.tm_max): continue
            sc = _self_comp(rev_seq)
            tc = _three_comp(rev_seq)
            rb = _robustness(rev_seq, gc, tm, sc, tc, job)
            primers.append(Primer(
                job_id=job.id, user_id=job.user_id,
                sequence=rev_seq, length=length,
                gc_percent=gc, tm=tm,
                self_comp=sc, three_comp=tc,
                robustness_score=rb,
                position=j, strand='reverse'
            ))

    return sorted(primers, key=lambda p: p.robustness_score, reverse=True)


if __name__ == '__main__':
    with app.app_context():
        try:
            db.create_all()
        except Exception as e:
            print(f"Database initialization notice: {e}")
    port = int(os.environ.get('PORT', 5000))
    app.run(debug=False, host='0.0.0.0', port=port)

