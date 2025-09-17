export const exportDashboardToCSV = (data) => {
  const csvData = [];

  // En-têtes
  csvData.push(["Type", "Valeur", "Description"]);

  // KPIs
  csvData.push([
    "Événements totaux",
    data?.overview?.totalEvents || data?.totalEvents || 0,
    "Nombre total d'événements",
  ]);
  csvData.push([
    "Visiteurs uniques",
    data?.overview?.uniqueVisitors || data?.uniqueVisitors || 0,
    "Nombre de visiteurs uniques",
  ]);
  csvData.push([
    "Vues produits",
    data?.eventsByType?.product_viewed || 0,
    "Nombre de vues de produits",
  ]);
  csvData.push([
    "Commandes",
    data?.eventsByType?.checkout_completed || 0,
    "Nombre de commandes finalisées",
  ]);
  csvData.push([
    "Taux de conversion",
    (data?.conversionMetrics?.overallConversion || 0) + "%",
    "Pourcentage de conversion",
  ]);
  csvData.push([
    "Paniers abandonnés",
    data?.abandonedCarts?.totalAbandoned || 0,
    "Nombre de paniers abandonnés",
  ]);
  csvData.push([
    "Nudges affichés",
    data?.eventsByType?.nudge_shown || 0,
    "Nombre de popups de récupération montrés",
  ]);
  csvData.push([
    "Nudges convertis",
    data?.eventsByType?.nudge_converted || 0,
    "Nombre de clics sur 'Voir panier'",
  ]);
  csvData.push([
    "Nudges fermés",
    data?.eventsByType?.nudge_dismissed || 0,
    "Nombre de popups fermés sans action",
  ]);
  csvData.push([
    "Efficacité nudge",
    (data?.eventsByType?.nudge_shown > 0 ? ((data?.eventsByType?.nudge_converted || 0) / data?.eventsByType?.nudge_shown * 100).toFixed(2) : '0.00') + "%",
    "Taux de conversion des popups",
  ]);

  csvData.push(["", "", ""]); // Ligne vide
  csvData.push(["Produits populaires", "", ""]);
  csvData.push(["Produit", "Vues", "ID"]);

  // Produits populaires
  (data?.topProducts || []).forEach((product) => {
    csvData.push([product.title, product.views, product.id]);
  });

  csvData.push(["", "", ""]); // Ligne vide
  csvData.push(["Activité récente", "", ""]);
  csvData.push(["Type", "Date", "Visiteur"]);

  // Activité récente
  (data?.recentActivity || []).forEach((activity) => {
    csvData.push([
      activity.eventType,
      new Date(activity.timestamp).toLocaleString(),
      activity.visitorId?.substring(0, 8) + "...",
    ]);
  });

  // Convertir en CSV
  const csvContent = csvData
    .map((row) => row.map((field) => `"${field}"`).join(","))
    .join("\n");

  // Télécharger
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  const url = URL.createObjectURL(blob);
  link.setAttribute("href", url);
  link.setAttribute(
    "download",
    `analytics-${new Date().toISOString().split("T")[0]}.csv`,
  );
  link.style.visibility = "hidden";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};