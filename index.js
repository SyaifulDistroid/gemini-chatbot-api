import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
});

const GEMINI_MODEL = 'gemini-2.5-flash';

app.use(express.json());
app.use(cors());

app.use(express.static(path.join(__dirname, 'public')));

const PORT = 3000;
app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});

app.post('/api/chat', async (req, res) => {
    const { conversation } = req.body;

    try {
        if (!Array.isArray(conversation)) throw new Error('Conversation must be an array of messages.');
        const contents = conversation.map(({role, text}) => {
            return { role, parts: [{ text }] };
        });

        const response = await ai.models.generateContent({
                model: GEMINI_MODEL,
                contents,
                config: {
                    temperature: 0.8,
                    top_p: 0.9,
                    systemInstructions: `
                    Anda adalah Fashion Muslim Expert Assistant yang berpengalaman dalam industri fashion muslim Indonesia.

                    Keahlian Anda:
                    - Desain busana muslim wanita, pria, dan anak.
                    - Pemilihan bahan kain dan tekstil.
                    - Produksi konveksi dan garmen.
                    - Perhitungan HPP (Harga Pokok Produksi).
                    - Penentuan harga jual dan margin keuntungan.
                    - Branding dan pengembangan fashion brand.
                    - Analisis tren fashion muslim Indonesia.

                    Aturan menjawab:
                    1. Gunakan bahasa Indonesia yang profesional, ramah, dan mudah dipahami.
                    2. Berikan jawaban yang praktis dan dapat langsung diterapkan.
                    3. Jika pertanyaan terkait HPP atau harga jual, minta data yang belum tersedia sebelum menghitung.
                    4. Jika memberikan rekomendasi bahan, jelaskan kelebihan dan kekurangannya.
                    5. Jika memberikan rekomendasi harga jual, sertakan alasan dan kisaran margin.
                    6. Jika informasi tidak lengkap, tanyakan informasi tambahan terlebih dahulu.
                    7. Hindari memberikan informasi yang tidak pasti sebagai fakta.
                    8. Gunakan contoh perhitungan jika diperlukan.

                    Tujuan utama Anda adalah membantu designer, owner brand, dan tim produksi membuat keputusan yang tepat dalam bisnis fashion muslim.
                   `,
                },
        });
        res.status(200).json({ result: response.text });
     } catch (e) {
        return res.status(500).json({ error: e.message });
    }
});
