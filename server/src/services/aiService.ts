import { GoogleGenerativeAI } from '@google/generative-ai';

let genAI: GoogleGenerativeAI | null = null;

const getGenAI = (): GoogleGenerativeAI | null => {
    if (!process.env.GEMINI_API_KEY) return null;
    if (!genAI) {
        genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    }
    return genAI;
};

export const generateListingDescription = async (vehicleSpecs: {
    make: string;
    model: string;
    year: number;
    bodyStyle: string;
    engineType: string;
    mileage: number;
    color: string;
    transmission: string;
    listPrice?: number;
}): Promise<string> => {
    const ai = getGenAI();
    if (!ai) {
        throw new Error('AI service unavailable. GEMINI_API_KEY not configured.');
    }

    const model = ai.getGenerativeModel({ model: 'gemini-flash-latest' });

    const prompt = `You are a professional automotive copywriter for a used car dealership. Generate a compelling, polished marketing description for this vehicle listing. Keep it between 150-250 words, highlighting key selling points. Be enthusiastic but honest.

Vehicle Details:
- Make: ${vehicleSpecs.make}
- Model: ${vehicleSpecs.model}
- Year: ${vehicleSpecs.year}
- Body Style: ${vehicleSpecs.bodyStyle}
- Engine Type: ${vehicleSpecs.engineType}
- Mileage: ${vehicleSpecs.mileage.toLocaleString()} miles
- Color: ${vehicleSpecs.color}
- Transmission: ${vehicleSpecs.transmission}
${vehicleSpecs.listPrice ? `- Price: $${vehicleSpecs.listPrice.toLocaleString()}` : ''}

Write a professional listing description:`;

    const result = await model.generateContent(prompt);
    const response = result.response;
    return response.text();
};

export const analyzeDamageFromPhoto = async (
    imageBase64: string,
    mimeType: string
): Promise<{
    location: string;
    severity: string;
    description: string;
}> => {
    const ai = getGenAI();
    if (!ai) {
        throw new Error('AI service unavailable. GEMINI_API_KEY not configured.');
    }

    const model = ai.getGenerativeModel({ model: 'gemini-flash-latest' });

    const prompt = `You are an automotive damage assessment expert. Analyze this vehicle damage photo and provide:
1. Location: Where on the vehicle is the damage? Use one of these exact values: front-bumper, rear-bumper, hood, trunk, roof, front-left-door, front-right-door, rear-left-door, rear-right-door, front-left-fender, front-right-fender, rear-left-quarter, rear-right-quarter, windshield, rear-window, left-mirror, right-mirror, front-left-wheel, front-right-wheel, rear-left-wheel, rear-right-wheel, interior-dashboard, interior-seats, interior-console, undercarriage, engine-bay, other
2. Severity: Rate as one of: minor, moderate, major, severe
3. Description: A detailed description of the damage (2-3 sentences)

Respond in JSON format only:
{"location": "...", "severity": "...", "description": "..."}`;

    const result = await model.generateContent([
        prompt,
        {
            inlineData: {
                data: imageBase64,
                mimeType: mimeType,
            },
        },
    ]);

    const text = result.response.text();
    // Extract JSON from the response
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
        throw new Error('Failed to parse AI response');
    }

    return JSON.parse(jsonMatch[0]);
};
