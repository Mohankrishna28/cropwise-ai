# LeafRise AI

LeafRise AI is a comprehensive agricultural assistant designed to empower farmers with AI-driven insights, marketplace access, and localized support. Built with a Flask backend and powered by Google Gemini, the platform provides tools ranging from crop disease detection to ROI calculations.

## Features

- **Crop Disease Detection**: Upload an image of a plant leaf to identify the plant, diagnose diseases, and receive treatment recommendations. Uses Google Gemini 1.5 Flash Vision capabilities.
- **Crop Recommendation**: Get AI-driven recommendations for optimal crops based on location, temperature, season, and water availability, referencing agricultural contexts.
- **ROI Calculation**: Calculate the estimated Return on Investment (ROI) and yield for a specific crop and land area.
- **Government Schemes Finder**: Discover top legitimate government agricultural schemes (Central or State) that match a farmer's profile.
- **Farmer-to-Buyer Direct Marketplace**: A dedicated space for farmers to list their harvests and buyers to view live listings, eliminating middlemen.
- **Multilingual Support & Text-to-Speech**: Translate agricultural insights into regional languages and synthesize text into speech for enhanced accessibility.
- **AI Chatbot**: An intelligent, conversational assistant tailored strictly for agricultural advice.
- **Progressive Web App (PWA) Ready**: Includes `manifest.json` and service worker (`sw.js`) for a seamless, app-like experience.
- **User Authentication**: Secure signup and login system integrated with SQLite.

## Technology Stack

- **Backend**: Python, Flask, Flask-CORS, Werkzeug
- **AI/ML**: Google Generative AI (Gemini 1.5 Flash), gTTS (Google Text-to-Speech)
- **Database**: SQLite (`users.db`)
- **Frontend**: HTML5, CSS3, Vanilla JavaScript, PWA configurations

## Installation & Setup

1. **Clone the repository or navigate to the project directory**:
   ```bash
   cd s_p_1
   ```

2. **Install Dependencies**:
   It's recommended to use a virtual environment.
   ```bash
   pip install -r requirements.txt
   ```

3. **Set Environment Variables**:
   The application uses Google Gemini model. Set your API key as an environment variable (or let it use the mock fallback data):
   ```bash
   # Windows (Command Prompt)
   set GEMINI_API_KEY=your_api_key_here

   # Windows (PowerShell)
   $env:GEMINI_API_KEY="your_api_key_here"

   # Linux/macOS
   export GEMINI_API_KEY="your_api_key_here"
   ```

4. **Run the Application**:
   ```bash
   python app.py
   ```

5. **Access the App**:
   Open your browser and navigate to `http://localhost:5000`.

## API Endpoints Overview

- `POST /predict`: Analyzes a plant leaf image (requires an image file).
- `POST /recommend`: Suggests crops based on climate parameters.
- `POST /api/calculate_roi`: Returns economic metrics for a crop/acreage.
- `POST /api/schemes`: Finds applicable government schemes.
- `GET /api/marketplace`: Retrieves all farmer listings.
- `POST /api/marketplace/add`: Adds a new listing to the marketplace.
- `POST /chat`: Chat with the agricultural AI assistant.
- `POST /translate`: Translates JSON response values into a target language.
- `POST /speak`: Converts text to base64 audio (gTTS).
- `POST /api/signup`, `POST /api/login`: User authentication.

## Fallback Modes

In the absence of a valid `GEMINI_API_KEY`, the platform smartly defaults to reliable fallback data to ensure the application remains functional for demonstration or testing purposes without breaking.

## License

This project is open source and available under the standard MIT License.
