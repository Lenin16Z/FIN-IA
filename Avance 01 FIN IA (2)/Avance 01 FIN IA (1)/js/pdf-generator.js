// pdf-generator.js - Versión mejorada
class PDFGenerator {
    constructor() {
        this.doc = new jsPDF();
    }

    async generateDashboardPDF() {
        try {
            // Capturar los gráficos del dashboard
            const charts = await this.captureCharts();
            
            // Obtener recomendaciones de IA en tiempo real
            const recommendations = await this.getAIRecommendations();
            
            // Crear documento PDF formal
            this.createFormalDocument(charts, recommendations);
            
            // Descargar PDF
            this.doc.save('dashboard-report.pdf');
        } catch (error) {
            console.error('Error generating PDF:', error);
        }
    }

    async captureCharts() {
        const charts = [];
        
        // Capturar cada gráfico del dashboard
        const chartElements = document.querySelectorAll('.chart-container, canvas');
        
        for (let element of chartElements) {
            try {
                // Usar html2canvas para capturar elementos del DOM
                const canvas = await html2canvas(element, {
                    scale: 2,
                    useCORS: true,
                    allowTaint: true
                });
                
                charts.push({
                    element: element,
                    canvas: canvas,
                    title: element.getAttribute('data-title') || 'Gráfico'
                });
            } catch (error) {
                console.warn('No se pudo capturar el gráfico:', error);
            }
        }
        
        return charts;
    }

    async getAIRecommendations() {
        try {
            // Usar el conector de DeepSeek existente
            const deepSeekConnector = window.deepSeekConnector || new DeepSeekConnector();
            
            // Obtener datos actuales del dashboard para contexto
            const dashboardData = this.getDashboardData();
            
            // Preparar prompt para IA
            const prompt = this.buildRecommendationPrompt(dashboardData);
            
            // Obtener recomendaciones de la IA
            const response = await deepSeekConnector.getRecommendations(prompt);
            
            return this.parseAIResponse(response);
        } catch (error) {
            console.error('Error getting AI recommendations:', error);
            return this.getFallbackRecommendations();
        }
    }

    getDashboardData() {
        // Recopilar datos actuales del dashboard
        // Esto dependerá de cómo esté estructurado tu dashboard
        const data = {
            metrics: this.getCurrentMetrics(),
            trends: this.getCurrentTrends(),
            alerts: this.getActiveAlerts()
        };
        
        return data;
    }

    buildRecommendationPrompt(dashboardData) {
        return `
        Como analista de datos experimentado, analiza la siguiente información del dashboard y proporciona exactamente 3 recomendaciones específicas y accionables:

        DATOS ACTUALES:
        - Métricas clave: ${JSON.stringify(dashboardData.metrics)}
        - Tendencias: ${JSON.stringify(dashboardData.trends)}
        - Alertas activas: ${JSON.stringify(dashboardData.alerts)}

        Por favor, genera 3 recomendaciones que sean:
        1. Relevantes para los datos actuales
        2. Específicas y medibles
        3. Accionables inmediatamente
        4. Basadas en patrones identificables

        Formato de respuesta: Array JSON con exactamente 3 recomendaciones.
        `;
    }

    parseAIResponse(response) {
        try {
            // Intentar parsear como JSON
            if (typeof response === 'string') {
                const jsonMatch = response.match(/\[.*\]/s);
                if (jsonMatch) {
                    return JSON.parse(jsonMatch[0]);
                }
            }
            
            // Si no es JSON válido, dividir en recomendaciones
            const recommendations = response.split('\n')
                .filter(rec => rec.trim().length > 0 && /^[0-9]\./.test(rec.trim()))
                .slice(0, 3)
                .map(rec => rec.replace(/^[0-9]\.\s*/, '').trim());
            
            return recommendations.length >= 3 ? recommendations : this.getFallbackRecommendations();
        } catch (error) {
            console.error('Error parsing AI response:', error);
            return this.getFallbackRecommendations();
        }
    }

    getFallbackRecommendations() {
        return [
            "Revisar métricas de rendimiento clave semanalmente",
            "Implementar seguimiento de tendencias a largo plazo",
            "Optimizar procesos basados en datos históricos"
        ];
    }

    createFormalDocument(charts, recommendations) {
        // Configuración inicial del documento
        this.doc.setFont('helvetica');
        this.doc.setFontSize(16);
        
        // Título formal
        this.doc.text('Reporte de Dashboard - Análisis Completo', 20, 20);
        this.doc.setFontSize(12);
        this.doc.text(`Generado el: ${new Date().toLocaleDateString()}`, 20, 30);
        
        let yPosition = 50;
        
        // Sección de gráficos
        this.doc.setFontSize(14);
        this.doc.text('Gráficos del Dashboard', 20, yPosition);
        yPosition += 10;
        
        // Insertar cada gráfico capturado
        for (let i = 0; i < charts.length; i++) {
            if (yPosition > 250) {
                this.doc.addPage();
                yPosition = 20;
            }
            
            const chart = charts[i];
            const imgData = chart.canvas.toDataURL('image/png');
            
            // Título del gráfico
            this.doc.setFontSize(12);
            this.doc.text(`${i + 1}. ${chart.title}`, 20, yPosition);
            yPosition += 5;
            
            // Insertar imagen del gráfico
            this.doc.addImage(imgData, 'PNG', 20, yPosition, 170, 80);
            yPosition += 90;
        }
        
        // Sección de recomendaciones de IA
        if (yPosition > 200) {
            this.doc.addPage();
            yPosition = 20;
        }
        
        this.doc.setFontSize(14);
        this.doc.text('Recomendaciones de IA', 20, yPosition);
        yPosition += 10;
        
        this.doc.setFontSize(11);
        recommendations.forEach((rec, index) => {
            if (yPosition > 270) {
                this.doc.addPage();
                yPosition = 20;
            }
            
            this.doc.text(`${index + 1}. ${rec}`, 25, yPosition);
            yPosition += 15;
        });
        
        // Pie de página
        this.addFooter();
    }

    addFooter() {
        const pageCount = this.doc.internal.getNumberOfPages();
        for (let i = 1; i <= pageCount; i++) {
            this.doc.setPage(i);
            this.doc.setFontSize(8);
            this.doc.text(
                `Página ${i} de ${pageCount} - Generado por Sistema de Análisis`,
                105, 
                287, 
                { align: 'center' }
            );
        }
    }
}

// Función global para generar PDF desde el dashboard
window.generateDashboardPDF = function() {
    const pdfGenerator = new PDFGenerator();
    pdfGenerator.generateDashboardPDF();
};