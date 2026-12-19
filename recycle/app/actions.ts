"use server";

export async function getOptimization(payload: any) { 
  const response = await fetch('http://localhost:8000/solve-route', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const result = await response.json();
  return result;
}

// exemple d'utilisation pour tester la connexion du microservice vroom
export const solveWasteCollection = async () => {
  const payload = {
    //  matrice de distance entre [Depot, Rest1, Rest2, Rest3]
    distances: [
      [0, 10, 20, 15], 
      [10, 0, 5, 25],  
      [20, 5, 0, 30],  
      [15, 25, 30, 0]  
    ],
    demands: [0, 5, 8, 3], // Le deopt n'as pas de commande
    capacities: [10, 10]   // 2 voitures
  };

  const res = await fetch('http://localhost:8000/solve-route', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = await res.json();
  console.log("Rutas optimizadas:", data.routes);
  return data.routes;
};
