const express = require('express');
const cors = require('cors');
const axios = require('axios');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: '50mb' }));

app.get('/', (req, res) => {
  res.json({ 
    status: 'ScanTrack Backend Server Running',
    version: '1.0.0'
  });
});

app.post('/api/analyze-image', async (req, res) => {
  try {
    const { imageData } = req.body;

    if (!imageData) {
      return res.status(400).json({ error: 'No image data provided' });
    }

    if (!process.env.ANTHROPIC_API_KEY) {
      return res.status(500).json({ error: 'API key not configured' });
    }

    const response = await axios.post(
      'https://api.anthropic.com/v1/messages',
      {
        model: 'claude-sonnet-4-20250514',
        max_tokens: 1000,
        messages: [{
          role: 'user',
          content: [{
            type: 'image',
            source: {
              type: 'base64',
              media_type: 'image/jpeg',
              data: imageData
            }
          }, {
            type: 'text',
            text: `Analyze this image and identify any product information visible. Look for:
- Product model name/number
- Serial number

IMPORTANT RULES:
1. The serial number must NOT include the model number. Extract only the unique serial identifier.
2. Check if the image is too blurry, out of focus, or unclear to read the text accurately.

Respond ONLY with a JSON object (no markdown, no backticks):
{
  "model": "model number or name",
  "serial": "serial number (excluding model)",
  "is_blurry": true or false,
  "quality_message": "explanation if blurry"
}

If you cannot find certain information, use "Not found" for that field.`
          }]
        }]
      },
      {
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': process.env.ANTHROPIC_API_KEY,
          'anthropic-version': '2023-06-01'
        }
      }
    );

    const textContent = response.data.content.find(item => item.type === 'text')?.text || '';
    const cleanText = textContent.replace(/```json|```/g, '').trim();
    const result = JSON.parse(cleanText);

    res.json(result);

  } catch (error) {
    console.error('Error:', error.response?.data || error.message);
    res.status(500).json({ 
      error: 'Failed to analyze image',
      details: error.message
    });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
