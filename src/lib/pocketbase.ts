import PocketBase from 'pocketbase'
export const pb = new PocketBase(import.meta.env.VITE_PB_URL ?? 'https://api-migracount.aifedespaix.com/')
// Par défaut, le SDK annule toute requête dont une autre vise la même URL : des créations envoyées
// ensemble s'annulaient, et une seule crise arrivait sur le serveur.
pb.autoCancellation(false)
