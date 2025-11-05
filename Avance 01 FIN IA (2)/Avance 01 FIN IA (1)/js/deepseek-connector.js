// deepseek-connector.js - Versión mejorada para recomendaciones
class DeepSeekConnector {
    constructor(apiKey) {
        this.apiKey = apiKey || 'tu-api-key-aqui';
        this.baseURL = 'https://api.deepseek.com/v1';
    }

    async getRecommendations(prompt) {
        try {
            const response = await fetch(`${this.baseURL}/chat/completions`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${this.apiKey}`
                },
                body: JSON.stringify({
                    model: "deepseek-chat",
                    messages: [
                        {
                            role: "system",
                            content: "Eres un analista de datos experto. Proporciona exactamente 3 recomendaciones específicas, accionables y basadas en datos. Responde siempre en el formato solicitado."
                        },
                        {
                            role: "user",
                            content: prompt
                        }
                    ],
                    max_tokens: 500,
                    temperature: 0.7
                })
            });

            if (!response.ok) {
                throw new Error(`Error en API: ${response.status}`);
            }

            const data = await response.json();
            return data.choices[0].message.content;
        } catch (error) {
            console.error('Error connecting to DeepSeek API:', error);
            throw error;
        }
    }

    // Método adicional para análisis más detallado
    async getDetailedAnalysis(dashboardData) {
        const prompt = `
        Analiza en profundidad los siguientes datos del dashboard y proporciona un análisis completo:

        DATOS:
        ${JSON.stringify(dashboardData, null, 2)}

        Por favor, incluye:
        1. Análisis de tendencias principales
        2. Puntos de preocupación
        3. Oportunidades identificadas
        4. 3 recomendaciones específicas y accionables

        Formato: Análisis estructurado en secciones claras.
        `;

        return await this.getRecommendations(prompt);
    }
}