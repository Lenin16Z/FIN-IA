// =========================
// 📊 DASHBOARD.JS MEJORADO
// =========================

class FinancialCalculator {
    static calculateProfitLoss(revenue, expenses) {
        return revenue - expenses;
    }

    static calculateROI(initialCapital, netProfit) {
        if (initialCapital === 0) return 0;
        return (netProfit / initialCapital) * 100;
    }

    static calculateProfitMargin(revenue, netProfit) {
        if (revenue === 0) return 0;
        return (netProfit / revenue) * 100;
    }

    static calculateExpenseRatio(expenses, revenue) {
        if (revenue === 0) return 0;
        return (expenses / revenue) * 100;
    }

    static calculateBreakEvenPoint(fixedExpenses, variableCosts, revenue) {
        if (variableCosts === 0) return 0;
        return (fixedExpenses / (revenue - variableCosts)) * 100;
    }
}

class Dashboard {
    constructor() {
        this.financialData = null;
        this.loadFinancialData();
    }

    // =====================
    // 🔹 Carga de Datos
    // =====================
    loadFinancialData() {
        // Primero intenta desde localStorage
        const storedData = localStorage.getItem("financialPlan");
        if (storedData) {
            this.financialData = JSON.parse(storedData);
        } else {
            // O alternativamente desde los parámetros URL
            const urlParams = new URLSearchParams(window.location.search);
            this.financialData = {
                businessType: urlParams.get("businessType") || "no especificado",
                initialCapital: parseFloat(urlParams.get("initialCapital")) || 0,
                fixedExpenses: parseFloat(urlParams.get("fixedExpenses")) || 0,
                variableCosts: parseFloat(urlParams.get("variableCosts")) || 0,
                expectedSales: parseFloat(urlParams.get("expectedSales")) || 0,
            };
        }

        if (this.financialData) {
            this.processFinancialData();
        } else {
            console.warn("⚠️ No se encontraron datos financieros para procesar.");
        }
    }

    // =====================
    // 🔹 Procesamiento
    // =====================
    processFinancialData() {
        if (!this.financialData) return;

        const { expectedSales, fixedExpenses, variableCosts, initialCapital } = this.financialData;

        // 🧮 Cálculos financieros precisos
        const monthlyRevenue = expectedSales;
        const monthlyVariableExpenses = variableCosts * 10; // suposición base: 10 unidades
        const totalExpenses = fixedExpenses + monthlyVariableExpenses;
        const netProfit = FinancialCalculator.calculateProfitLoss(monthlyRevenue, totalExpenses);
        const roi = FinancialCalculator.calculateROI(initialCapital, netProfit);
        const profitMargin = FinancialCalculator.calculateProfitMargin(monthlyRevenue, netProfit);
        const expenseRatio = FinancialCalculator.calculateExpenseRatio(totalExpenses, monthlyRevenue);
        const breakEven = FinancialCalculator.calculateBreakEvenPoint(fixedExpenses, variableCosts, monthlyRevenue);

        // 📊 Actualizar la interfaz
        this.updateDashboard({
            monthlyRevenue,
            totalExpenses,
            netProfit,
            roi,
            profitMargin,
            expenseRatio,
            breakEven
        });

        // 📈 Generar gráficos y recomendaciones
        this.generateCharts(monthlyRevenue, totalExpenses, netProfit);
        this.generateAIRecommendations();
    }

    // =====================
    // 🔹 Actualizar interfaz
    // =====================
    updateDashboard(data) {
        const formatMoney = (value) => `S/${value.toLocaleString(undefined, { minimumFractionDigits: 2 })}`;

        const fields = {
            totalRevenue: formatMoney(data.monthlyRevenue),
            operatingExpenses: formatMoney(data.totalExpenses),
            netProfit: formatMoney(data.netProfit),
        };

        for (const id in fields) {
            const element = document.getElementById(id);
            if (element) element.textContent = fields[id];
        }

        if (document.getElementById("roiValue")) {
            document.getElementById("roiValue").textContent = `${data.roi.toFixed(2)}%`;
        }
        if (document.getElementById("profitMargin")) {
            document.getElementById("profitMargin").textContent = `${data.profitMargin.toFixed(2)}%`;
        }
        if (document.getElementById("expenseRatio")) {
            document.getElementById("expenseRatio").textContent = `${data.expenseRatio.toFixed(2)}%`;
        }

        const businessTypeNames = {
            cafeteria: "Cafetería",
            tienda_online: "Tienda Online",
            minimarket: "Minimarket",
            consultoria: "Consultoría"
        };
        const businessName = businessTypeNames[this.financialData.businessType] || "Negocio";
        const title = document.querySelector("h1");
        if (title) title.textContent = `Resumen Ejecutivo - ${businessName}`;
    }

    // =====================
    // 🔹 Gráficos
    // =====================
    generateCharts(revenue, expenses, profit) {
        const ctx = document.getElementById("financialChart");
        if (!ctx) return;

        new Chart(ctx, {
            type: "bar",
            data: {
                labels: ["Ingresos", "Gastos", "Utilidad"],
                datasets: [{
                    label: "Resultados Mensuales (S/)",
                    data: [revenue, expenses, profit],
                    borderWidth: 1
                }]
            },
            options: {
                scales: {
                    y: { beginAtZero: true }
                }
            }
        });
    }

    // =====================
    // 🔹 Recomendaciones (IA básica)
    // =====================
    generateAIRecommendations() {
        if (!this.financialData) return;

        const { expectedSales, fixedExpenses, variableCosts, initialCapital } = this.financialData;
        const recommendations = [];

        if (expectedSales < fixedExpenses) {
            recommendations.push("💡 Incrementa tus ventas o reduce tus gastos fijos: estás por debajo del punto de equilibrio.");
        } else if (variableCosts > expectedSales * 0.5) {
            recommendations.push("⚠️ Los costos variables son altos. Considera negociar con proveedores o automatizar procesos.");
        } else {
            recommendations.push("✅ Tu estructura financiera es saludable. Mantén tu nivel de eficiencia y monitorea tu ROI mensualmente.");
        }

        if (initialCapital > 0) {
            recommendations.push("📈 Reinvertir parte de tus ganancias puede mejorar el crecimiento a mediano plazo.");
        }

        const container = document.getElementById("aiRecommendations");
        if (container) {
            container.innerHTML = recommendations.map(r => `<p>${r}</p>`).join("");
        }
    }
}

// =========================
// 🚀 Inicialización
// =========================
document.addEventListener("DOMContentLoaded", () => {
    new Dashboard();
});
