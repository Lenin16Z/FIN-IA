// ia-analyzer.js
class IAFinancialAnalyzer {
    constructor() {
        this.connector = new DeepSeekConnector();
    }

    async analyzeFromLocalStorage() {
        try {
            const savedData = localStorage.getItem('businessPlanData');
            if (!savedData) {
                this.showError('No se encontraron datos del plan de negocio.');
                return;
            }

            const financialData = JSON.parse(savedData);
            await this.startAnalysis(financialData);
            
        } catch (error) {
            console.error('Error:', error);
            this.showError('Error al cargar los datos para análisis.');
        }
    }

    async startAnalysis(financialData) {
        this.showLoadingState();
        
        try {
            const analysis = await this.connector.analyzeBusinessPlan(financialData);
            this.displayResults(analysis);
            
        } catch (error) {
            console.error('Error en análisis IA:', error);
            this.showFallbackAnalysis(financialData);
        }
    }

    showLoadingState() {
        const container = document.getElementById('aiRecommendations');
        if (container) {
            container.innerHTML = `
                <div class="loading">
                    <i class="fas fa-robot fa-spin"></i>
                    <p>Conectando con IA para análisis en tiempo real...</p>
                    <small>Analizando viabilidad y generando recomendaciones</small>
                </div>
            `;
        }
    }

    displayResults(analysis) {
        this.updateViabilityBadge(analysis.viability, analysis.viability_reason);
        this.displayRecommendations(analysis.recommendations);
        this.displayInsights(analysis.key_insights);
    }

    updateViabilityBadge(viability, reason) {
        const badge = document.getElementById('viabilityBadge');
        const reasonElement = document.getElementById('viabilityReason');
        
        if (badge) {
            badge.className = `viability-badge viability-${viability.toLowerCase()}`;
            badge.innerHTML = `<i class="fas fa-chart-line"></i><span>Viabilidad: ${viability}</span>`;
        }
        
        if (reasonElement) {
            reasonElement.textContent = reason;
        }
    }

    displayRecommendations(recommendations) {
        const container = document.getElementById('aiRecommendations');
        if (!container) return;

        container.innerHTML = '';

        recommendations.forEach(rec => {
            const recElement = document.createElement('div');
            recElement.className = `recommendation-item ${rec.type}`;
            recElement.innerHTML = `
                <div class="recommendation-title">
                    <i class="fas fa-${this.getRecommendationIcon(rec.type)}"></i>
                    ${rec.title}
                </div>
                <div class="recommendation-content">${rec.content}</div>
            `;
            container.appendChild(recElement);
        });
    }

    displayInsights(insights) {
        const container = document.getElementById('aiRecommendations');
        if (!container || !insights) return;

        const insightsSection = document.createElement('div');
        insightsSection.className = 'insights-section';
        insightsSection.innerHTML = '<h4><i class="fas fa-lightbulb"></i> Insights Clave</h4>';
        
        insights.forEach(insight => {
            const insightElement = document.createElement('div');
            insightElement.className = 'insight-item';
            insightElement.textContent = insight;
            insightsSection.appendChild(insightElement);
        });
        
        container.appendChild(insightsSection);
    }

    getRecommendationIcon(type) {
        const icons = {
            success: 'check-circle',
            warning: 'exclamation-triangle', 
            danger: 'exclamation-circle',
            info: 'info-circle'
        };
        return icons[type] || 'robot';
    }

    showFallbackAnalysis(financialData) {
        const analysis = {
            viability: "Media",
            viability_reason: "Análisis básico realizado",
            recommendations: [
                {
                    type: "info",
                    title: "Análisis Local",
                    content: "Mostrando análisis con datos disponibles"
                }
            ],
            key_insights: [
                `Para análisis avanzado con IA, configura tu API key`
            ]
        };
        
        this.displayResults(analysis);
    }

    showError(message) {
        const container = document.getElementById('aiRecommendations');
        if (container) {
            container.innerHTML = `
                <div class="recommendation-item danger">
                    <div class="recommendation-title">
                        <i class="fas fa-exclamation-triangle"></i>
                        Error
                    </div>
                    <div class="recommendation-content">${message}</div>
                </div>
            `;
        }
    }
}

// Inicialización automática
document.addEventListener('DOMContentLoaded', function() {
    console.log('IA Analyzer inicializado');
    window.iaAnalyzer = new IAFinancialAnalyzer();
    
    // Esperar a que la página cargue completamente
    setTimeout(() => {
        window.iaAnalyzer.analyzeFromLocalStorage();
    }, 1500);
});