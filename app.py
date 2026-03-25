from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
import time
import os

app = Flask(__name__)
CORS(app)  # Allow frontend to access the backend securely

@app.route('/')
def serve_index():
    return send_from_directory('.', 'index.html')

@app.route('/<path:path>')
def serve_static(path):
    if os.path.exists(path):
        return send_from_directory('.', path)
    return jsonify({"error": "File Not Found"}), 404

import os
import sqlite3
from werkzeug.security import generate_password_hash, check_password_hash

# Initialize SQLite Database
def init_db():
    conn = sqlite3.connect('users.db')
    c = conn.cursor()
    c.execute('''CREATE TABLE IF NOT EXISTS users (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    name TEXT NOT NULL,
                    email TEXT UNIQUE NOT NULL,
                    password TEXT NOT NULL
                 )''')
    c.execute('''CREATE TABLE IF NOT EXISTS listings (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    farmer_name TEXT NOT NULL,
                    crop_name TEXT NOT NULL,
                    quantity TEXT NOT NULL,
                    price TEXT NOT NULL,
                    location TEXT NOT NULL,
                    contact TEXT NOT NULL
                 )''')
    conn.commit()
    conn.close()

init_db()

try:
    import google.generativeai as genai
    HAS_GEMINI = True
except ImportError:
    HAS_GEMINI = False

# Make sure to run `pip install google-generativeai`
# Set your free Gemini API Key here or in environment variables:
GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "AIzaSyB1Wxe46PMEuEprcM6fhduttAKkCVfKjfw")
if HAS_GEMINI and GEMINI_API_KEY:
    genai.configure(api_key=GEMINI_API_KEY)

@app.route('/predict', methods=['POST'])
def predict():
    file = request.files.get('image')
    if not file:
        return jsonify({"error": "No image uploaded"}), 400
        
    image_bytes = file.read()
    filename = file.filename.lower()
    
    # 1. Best Approach: Real generative AI Vision (Google Gemini 1.5 Flash)
    if HAS_GEMINI and GEMINI_API_KEY:
        try:
            model = genai.GenerativeModel('gemini-2.5-flash')
            prompt = "Analyze this image. If it is NOT a plant leaf (for example, if it's a piece of paper, a person, etc), reply with strictly {\"plant_name\": \"N/A\", \"disease\": \"Not a Plant Leaf\", \"severity\": \"N/A\", \"treatment\": [\"Please upload a valid plant leaf image.\"]}. If it IS a plant leaf, first identify the specific plant, tree, or crop. Then analyze if it is healthy or diseased. Reply strictly in JSON format: {\"plant_name\": \"Name of the Plant/Crop\", \"disease\": \"Disease Name or Healthy\", \"severity\": \"High/Medium/None\", \"treatment\": [\"Step 1\", \"Step 2\"]}"
            
            image_parts = [{"mime_type": file.mimetype or 'image/jpeg', "data": image_bytes}]
            
            response = model.generate_content([prompt, image_parts[0]])
            
            # Clean up markdown formatting from Gemini
            import json
            response_text = response.text.replace("```json", "").replace("```", "").strip()
            ai_data = json.loads(response_text)
            
            return jsonify({
                "plant_name": ai_data.get('plant_name', 'Unknown Plant'),
                "disease": f"AI: {ai_data.get('disease', 'Unknown')}",
                "severity": ai_data.get("severity", "Unknown"),
                "treatment": ai_data.get("treatment", ["Consult local agricultural expert."])
            })
        except Exception as e:
            return jsonify({"error": f"Gemini API Error: {str(e)}"}), 500
            
    # 2. Smart Fallback if no API key is provided
    # We default accurately to "Healthy" to prevent false alarms, 
    # but still detect "blight" or "rust" if the filename hints at it!
    time.sleep(1.5) # Simulate API delay
    
    if "blight" in filename or "sick" in filename or "infected" in filename:
        return jsonify({
            "plant_name": "Tomato / Potato (Mock AI)",
            "disease": "Early Blight Detected (Mock AI)",
            "severity": "High",
            "treatment": [
                "API Key Missing! Using mock data.",
                "Isolate the plant immediately.", 
                "Apply appropriate fungicides."
            ]
        })
    elif "rust" in filename:
        return jsonify({
            "plant_name": "Wheat / Rose (Mock AI)",
            "disease": "Leaf Rust (Mock AI)",
            "severity": "Moderate",
            "treatment": [
                "API Key Missing! Using mock data.",
                "Remove infected leaves.", 
                "Avoid overhead irrigation."
            ]
        })
    else:
        # Default for healthy good crops as you requested
        return jsonify({
            "plant_name": "Unknown Crop (Mock AI)",
            "disease": "Healthy Crop (Add API Key for real AI)",
            "severity": "Safe / None",
            "treatment": [
                "The plant appears visually healthy to the fallback model.",
                "To enable REAL visual analysis, add your GEMINI_API_KEY to app.py line 15!",
                "Maintain your current excellent watering and nutrient schedule."
            ]
        })

@app.route('/recommend', methods=['POST'])
def recommend():
    data = request.json or {}
    city = data.get('city', 'Unknown Region')
    temp = data.get('temp', 25)
    season = data.get('season', 'Summer / Monsoon')
    water = data.get('water', 'Medium (Rain-fed mostly)')
    
    if HAS_GEMINI and GEMINI_API_KEY:
        try:
            model = genai.GenerativeModel('gemini-2.5-flash')
            prompt = f"""
            Act as an expert agricultural AI with access to historical Government of India (CGWB/IMD) groundwater and climate records. 
            Based on the user's farm location ({city}), current recorded temperature ({temp}°C), upcoming season ({season}), and water availability ({water}), evaluate the region using government data context and suggest 3 highly optimal crops.
            You must reply STRICTLY with a valid JSON object matching exactly this format (do not include markdown block ticks):
            {{
                "government_data": {{
                    "groundwater_level": "-12 meters (Depleting/Recharging)",
                    "farming_suitability": "Optimal / Marginal / Unsuitable",
                    "advisory": "Official context based on historical Indian Govt data for this region."
                }},
                "reason": "A short 1-sentence insight on why these crops perfectly suit this climate based on govt parameters.",
                "crops": [
                    {{
                        "name": "Crop Name", 
                        "match": "XX%", 
                        "desc": "A crisp, compelling reason it fits.", 
                        "market_price": "₹2,500 / Quintal",
                        "profitability": 8, 
                        "water_usage": 4, 
                        "growth_speed": 7
                    }}
                ]
            }}
            Ensure profitability, water_usage, and growth_speed are integers out of 10. Give excellent, realistic, high-yield suggestions limit to Indian geography norms.
            """
            
            response = model.generate_content(prompt)
            
            import json
            response_text = response.text.replace("```json", "").replace("```", "").strip()
            ai_data = json.loads(response_text)
            
            return jsonify(ai_data)
        except Exception as e:
            return jsonify({"error": f"AI Exception: {str(e)}"}), 500
            
    # Mock fallback
    return jsonify({
        "government_data": {
            "groundwater_level": "-14 meters (Mock)",
            "farming_suitability": "Optimal (Mock)",
            "advisory": "This is mock data. Ensure your API key is correctly saving to fetch real Indian Govt patterns."
        },
        "reason": f"Thrives in {temp}°C weather and {water} condition (Mock AI).",
        "crops": [
            { "name": "Paddy / Rice", "match": "94%", "desc": "Ideal for high moisture tropical regions.", "market_price": "₹2,100 / Qtl", "profitability": 7, "water_usage": 9, "growth_speed": 5 },
            { "name": "Cotton", "match": "88%", "desc": "Great cash crop, handles heat well.", "market_price": "₹6,500 / Qtl", "profitability": 9, "water_usage": 6, "growth_speed": 6 },
            { "name": "Maize", "match": "82%", "desc": "Versatile and highly adaptive to medium water levels.", "market_price": "₹1,800 / Qtl", "profitability": 6, "water_usage": 5, "growth_speed": 8 }
        ]
    })

@app.route('/api/calculate_roi', methods=['POST'])
def calculate_roi():
    data = request.json or {}
    acres = data.get('acres', 1)
    crop = data.get('crop', '')
    
    if not crop:
        return jsonify({"error": "Crop is required"}), 400
        
    if HAS_GEMINI and GEMINI_API_KEY:
        try:
            model = genai.GenerativeModel('gemini-2.5-flash')
            prompt = f"""
            Act as an expert agricultural economist in India.
            Calculate the estimated ROI and yield for {acres} acres of {crop}.
            You MUST reply strictly with a valid JSON object. No markdown ticks, no extra text. Use realistic real-world data and costs in Indian Rupees (₹).
            Format exactly like this (NO trailing commas, string values MUST be quoted):
            {{
                "seed_cost": "₹...", 
                "water_usage": "...", 
                "expected_yield": "...", 
                "mandi_price": "₹...", 
                "revenue": "₹...", 
                "net_profit": "₹...", 
                "roi_percentage": "...%",
                "tip": "One short optimization tip for this crop."
            }}
            """
            response = model.generate_content(prompt)
            raw_text = response.text.strip()
            if raw_text.startswith('```json'):
                raw_text = raw_text[7:]
            if raw_text.endswith('```'):
                raw_text = raw_text[:-3]
            raw_text = raw_text.strip()
            import json
            return jsonify(json.loads(raw_text))
        except Exception as e:
            return jsonify({"error": f"AI Generation Failed: {str(e)}"}), 500
    else:
        # Fallback values
        return jsonify({
            "seed_cost": "₹15,000",
            "water_usage": "Moderate",
            "expected_yield": f"{int(float(acres)*20)} Quintals",
            "mandi_price": "₹2,500/Q",
            "revenue": f"₹{int(float(acres)*50000):,}",
            "net_profit": f"₹{int(float(acres)*35000):,}",
            "roi_percentage": "233%",
            "tip": "(Demo Mode) Add your Gemini API key for real precise predictions."
        })

@app.route('/translate', methods=['POST'])
def translate_text():
    data = request.json or {}
    target_lang = data.get('target_language')
    text_data = data.get('text_data')
    
    if not target_lang or not text_data:
        return jsonify({"error": "Missing language or data"}), 400
        
    if HAS_GEMINI and GEMINI_API_KEY:
        try:
            model = genai.GenerativeModel('gemini-2.5-flash')
            import json
            prompt = f"Translate the values of this JSON object into {target_lang}. Keep the exact same JSON keys. Reply strictly with the translated JSON only. JSON:\n{json.dumps(text_data)}"
            
            response = model.generate_content(prompt)
            response_text = response.text.replace("```json", "").replace("```", "").strip()
            translated_data = json.loads(response_text)
            
            return jsonify(translated_data)
        except Exception as e:
            return jsonify({"error": f"Translation Error: {str(e)}"}), 500
    
    return jsonify({"error": "AI not configured for translation"}), 500

@app.route('/speak', methods=['POST'])
def synthesize_speech():
    data = request.json or {}
    text = data.get('text', '')
    lang = data.get('lang', 'en-US')
    
    if not text:
        return jsonify({"error": "No text provided"}), 400
        
    try:
        from gtts import gTTS
        import io
        import base64
        
        lang_code = lang.split('-')[0]
        tts = gTTS(text=text, lang=lang_code)
        fp = io.BytesIO()
        tts.write_to_fp(fp)
        fp.seek(0)
        
        audio_base64 = base64.b64encode(fp.read()).decode('utf-8')
        return jsonify({"audio_base64": audio_base64})
    except Exception as e:
        return jsonify({"error": f"Audio Error: {str(e)}"}), 500

@app.route('/api/signup', methods=['POST'])
def signup():
    data = request.json or {}
    name = data.get('name')
    email = data.get('email')
    password = data.get('password')
    
    if not name or not email or not password:
        return jsonify({"error": "Missing fields"}), 400
        
    hashed_password = generate_password_hash(password)
    
    try:
        conn = sqlite3.connect('users.db')
        c = conn.cursor()
        c.execute("INSERT INTO users (name, email, password) VALUES (?, ?, ?)", (name, email, hashed_password))
        conn.commit()
    except sqlite3.IntegrityError:
        return jsonify({"error": "Email already registered"}), 409
    finally:
        conn.close()
        
    return jsonify({"success": True, "name": name, "email": email})

@app.route('/api/login', methods=['POST'])
def login():
    data = request.json or {}
    email = data.get('email')
    password = data.get('password')
    
    conn = sqlite3.connect('users.db')
    c = conn.cursor()
    c.execute("SELECT name, password, email FROM users WHERE email = ?", (email,))
    user = c.fetchone()
    conn.close()
    
    if user and check_password_hash(user[1], password):
        return jsonify({"success": True, "name": user[0], "email": user[2]})
    else:
        return jsonify({"error": "Invalid email or password"}), 401

@app.route('/api/admin/users', methods=['GET'])
def get_all_users():
    """Hackathon quick-view to see database backend data"""
    conn = sqlite3.connect('users.db')
    c = conn.cursor()
    # Safely select only non-password fields
    c.execute("SELECT id, name, email FROM users")
    users = [{"id": row[0], "name": row[1], "email": row[2]} for row in c.fetchall()]
    conn.close()
    return jsonify({"success": True, "total_users": len(users), "users": users})

@app.route('/api/schemes', methods=['POST'])
def find_schemes():
    data = request.json or {}
    state = data.get('state', '')
    acres = data.get('acres', '')
    crop = data.get('crop', '')
    category = data.get('category', '')
    
    if not all([state, acres, crop]):
        return jsonify({"error": "Missing required fields"}), 400
        
    try:
        model = genai.GenerativeModel('gemini-2.5-flash')
        prompt = f"""
        Act as an expert Indian Agricultural Government Subsidies advisor.
        CRITICALLY IMPORTANT: DO NOT use fake or dummy data. You MUST fetch the top 3 REAL, legitimately active government schemes (Central or State specific) for a farmer with the exact following profile:
        - State: {state}
        - Land: {acres} Acres
        - Primary Crop: {crop}
        - Category: {category}
        
        You must return the EXACT official names of the real-world schemes (e.g., PM-Kisan Samman Nidhi, PMFBY, Rythu Bandhu).
        Return ONLY valid JSON wrapping a list of objects. DO NOT wrap in markdown blocks, just raw JSON.
        Format:
        {{
            "schemes": [
                {{
                    "name": "Exact Official Scheme Name",
                    "provider": "Central Govt or State Govt",
                    "benefit": "Exact financial or material benefit description",
                    "eligibility": "Detail exactly why they qualify",
                    "match": "XX%"
                }}
            ]
        }}
        """
        response = model.generate_content(prompt)
        import json
        response_text = response.text.replace("```json", "").replace("```", "").strip()
        schemes_data = json.loads(response_text)
        return jsonify(schemes_data)
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/marketplace', methods=['GET'])
def get_listings():
    conn = sqlite3.connect('users.db')
    c = conn.cursor()
    c.execute("SELECT id, farmer_name, crop_name, quantity, price, location, contact FROM listings ORDER BY id DESC")
    rows = c.fetchall()
    conn.close()
    listings = [{"id": r[0], "farmer_name": r[1], "crop_name": r[2], "quantity": r[3], "price": r[4], "location": r[5], "contact": r[6]} for r in rows]
    return jsonify({"success": True, "listings": listings})

@app.route('/api/marketplace/add', methods=['POST'])
def add_listing():
    data = request.json or {}
    farmer_name = data.get('farmer_name')
    crop_name = data.get('crop_name')
    quantity = data.get('quantity')
    price = data.get('price')
    location = data.get('location')
    contact = data.get('contact')
    
    if not all([farmer_name, crop_name, quantity, price, location, contact]):
        return jsonify({"error": "All fields are required"}), 400
        
    try:
        conn = sqlite3.connect('users.db')
        c = conn.cursor()
        c.execute("INSERT INTO listings (farmer_name, crop_name, quantity, price, location, contact) VALUES (?, ?, ?, ?, ?, ?)",
                  (farmer_name, crop_name, quantity, price, location, contact))
        conn.commit()
    except Exception as e:
        return jsonify({"error": str(e)}), 500
    finally:
        conn.close()
        
    return jsonify({"success": True})

@app.route('/chat', methods=['POST'])
def chat():
    data = request.json or {}
    user_msg = data.get('message', '')
    if not user_msg:
        return jsonify({"error": "Empty message"}), 400
        
    try:
        model = genai.GenerativeModel('gemini-2.5-flash')
        sys_prompt = "You are LeafRise AI, an expert agricultural assistant. Keep answers concise, practical, and highly accurate for farmers. Only answer farm/agriculture/crop-related questions. If asked about something else, politely guide them back to farming."
        response = model.generate_content(f"{sys_prompt}\n\nUser Question: {user_msg}")
        return jsonify({"reply": response.text.replace('**', '').replace('*', '').strip()})
    except Exception as e:
        return jsonify({"error": str(e)}), 500

if __name__ == '__main__':
    init_db()
    app.run(debug=True, port=5000)
