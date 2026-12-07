module.exports = {
  id: 'presupuesto', name: 'Presupuesto y gastos', audience: 'Viajero', complexity: 'standard', specialist: 'planificador',
  description: 'Introduce presupuesto, gastos y moneda.',
  example: 'Presupuesté ₡40.000. Gasté ₡15.000 en transporte, ₡9.500 en comida y ₡6.500 en entradas.',
  inputs: ['presupuesto, moneda y gastos descritos por el usuario'], outputs: ['clasificación y comparación de gastos', 'fuente y fecha del tipo de cambio/combustible si están disponibles'],
  instruction: 'Clasifica los gastos y presenta montos por moneda. Usa el tipo de cambio de Hacienda y precios de combustible RECOPE del contexto indicando fecha y fuente. Diferencia estimaciones de precios reales.',
};
