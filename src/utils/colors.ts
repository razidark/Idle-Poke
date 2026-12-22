export const getTypeColor = (type: string) => {
  const colors: Record<string, string> = {
    Normal: 'bg-gray-400 text-gray-900',
    Fire: 'bg-orange-500 text-gray-900',
    Water: 'bg-blue-500 text-white',
    Grass: 'bg-green-500 text-gray-900',
    Electric: 'bg-yellow-400 text-gray-900',
    Bug: 'bg-lime-500 text-gray-900',
    Flying: 'bg-indigo-400 text-white',
    Rock: 'bg-amber-700 text-white',
    Ground: 'bg-amber-600 text-white',
    Psychic: 'bg-pink-500 text-white',
    Poison: 'bg-purple-500 text-white',
    Ghost: 'bg-indigo-800 text-white',
    Ice: 'bg-cyan-300 text-gray-900',
    Dragon: 'bg-indigo-600 text-white',
    Fighting: 'bg-red-700 text-white',
    Fairy: 'bg-pink-300 text-gray-900',
    Steel: 'bg-gray-500 text-white',
    Dark: 'bg-zinc-800 text-amber-200 border border-zinc-600',
  };
  return colors[type] || 'bg-gray-400 text-gray-900';
};
