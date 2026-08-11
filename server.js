require('dotenv').config();
const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const { GoogleGenAI } = require('@google/genai');

const app = express();
app.use(cors());
app.use(express.json());

// Serve static frontend files from 'public' directory
app.use(express.static(path.join(__dirname, 'public')));

// Fallback to index.html for root
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Load System Instructions from SKILL.md
function getSystemInstruction() {
    let skillContent = '';
    try {
        const skillPath = path.join(__dirname, 'SKILL.md');
        if (fs.existsSync(skillPath)) {
            skillContent = fs.readFileSync(skillPath, 'utf-8');
        }
    } catch (e) {
        console.error("Error reading SKILL.md", e);
    }

    return skillContent + `

STRICT RULES ADDENDUM FOR JSON OUTPUT:
CRITICAL: YOU MUST OUTPUT STRICT, VALID JSON. DO NOT USE REAL/LITERAL NEWLINES INSIDE STRINGS. YOU MUST ESCAPE NEWLINES AS "\\n".
IF the user asks about an out-of-scope region (e.g. anything not AlUla, Jeddah, Diriyah, Al-Ahsa, or Hail), you MUST output ONLY this JSON format:
{
  "error": "عذراً، معلوماتي موثقة ومتاحة حالياً فقط عن (العلا، جدة التاريخية، الدرعية، الأحساء، حائل). لا أملك معلومات موثقة حول هذا الاستفسار حالياً."
}
IF the user asks about an IN-SCOPE region, output EXACTLY this JSON structure:
{
  "title": "Arabic Name | English Name",
  "overview": "Arabic paragraph\\n---\\nEnglish paragraph",
  "landmarks": [
    "🏛️ Arabic name – brief Arabic description | English name – brief English description"
  ],
  "tips": [
    "💡 Arabic tip label: Arabic tip text | English tip label: English tip text"
  ],
  "suggestions": [
    "Suggested question 1",
    "Suggested question 2",
    "Suggested question 3"
  ]
}
Provide at minimum 4 landmarks and 4 travel tips, and 2-3 suggestions.
Output pure JSON only without any markdown fences.`;
}

// Robust JSON extractor
function extractJSON(text) {
    let cleaned = text.trim();
    if (cleaned.startsWith('```json')) cleaned = cleaned.replace(/^```json\s*/, '').replace(/\s*```$/, '');
    else if (cleaned.startsWith('```')) cleaned = cleaned.replace(/^```\s*/, '').replace(/\s*```$/, '');
    
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end !== -1 && end > start) {
        cleaned = cleaned.substring(start, end + 1);
    }
  
    cleaned = cleaned
        .replace(/\\\\n/g, "___ESCAPED_NEWLINE___") 
        .replace(/\\n/g, "___LITERAL_NEWLINE___")   
        .replace(/\r?\n/g, " ")                    
        .replace(/___LITERAL_NEWLINE___/g, "\\n")
        .replace(/___ESCAPED_NEWLINE___/g, "\\\\n");
  
    try { 
        return JSON.parse(cleaned); 
    } catch(e) {
        throw new Error(`Invalid JSON. Raw: ${text.slice(0, 300)}`);
    }
}

// API Route for AI Exploration
app.post('/api/explore', async (req, res) => {
    const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
    if (!GEMINI_API_KEY) {
        return res.status(503).json({ error: "GEMINI_API_KEY is not configured in .env" });
    }

    const query = (req.body.query || "").trim();
    if (!query) {
        return res.status(400).json({ error: "Query cannot be empty." });
    }

    try {
        const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
        const userPrompt = `Generate a comprehensive tourism guide for: "${query}" in Saudi Arabia. Respond with ONLY a raw JSON object.`;

        const response = await ai.models.generateContent({
            model: "gemini-3.5-flash",
            contents: userPrompt,
            config: {
                systemInstruction: getSystemInstruction(),
                responseMimeType: "application/json",
                temperature: 0.15,
                topP: 0.85,
                safetySettings: [
                    { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_NONE" },
                    { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_NONE" },
                    { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_NONE" },
                    { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_NONE" }
                ]
            },
        });

        const rawText = response.text || "";
        if (!rawText.trim()) {
            return res.status(502).json({ error: "AI returned empty response." });
        }

        const parsed = extractJSON(rawText);
        
        // Pass through error if out of scope
        if (parsed.error) {
            return res.json({ error: parsed.error });
        }

        // Validate basic structure
        if (!parsed.title || !parsed.overview || !Array.isArray(parsed.landmarks) || !Array.isArray(parsed.tips) || !Array.isArray(parsed.suggestions)) {
            throw new Error("Missing required fields in AI JSON response.");
        }

        res.json({
            title: String(parsed.title),
            overview: String(parsed.overview),
            landmarks: parsed.landmarks.map(String),
            tips: parsed.tips.map(String),
            suggestions: parsed.suggestions.map(String)
        });

    } catch (err) {
        console.error("[/api/explore] Error:", err.message);
        res.status(500).json({ error: `AI error: ${err.message}` });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`=========================================`);
    console.log(`ATHAR Backend Server is running!`);
    console.log(`Access the platform at: http://localhost:${PORT}`);
    console.log(`=========================================`);
});
