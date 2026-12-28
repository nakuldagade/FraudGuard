// "transactionCount5m" -> "Transaction count 5m"
export const humanizeKey = (key: string) => {
  const words = key.replace(/([a-z])([A-Z0-9])/g, '$1 $2').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
};
