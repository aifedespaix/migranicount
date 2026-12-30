import { createRouter, createWebHistory } from 'vue-router'
import StatsView from '../views/StatsView.vue'
import ListView from '../views/ListView.vue'
import CatalogView from '../views/CatalogView.vue'
import SettingsView from '../views/SettingsView.vue'
import ProfileView from '../views/ProfileView.vue'
import ConfidentialiteView from '../views/ConfidentialiteView.vue'
import MentionsLegalesView from '../views/MentionsLegalesView.vue'
import DuplicatesView from '../views/DuplicatesView.vue'
import CatalogMergeView from '../views/CatalogMergeView.vue'
import MedicationView from '../views/MedicationView.vue'
import MigraineView from '../views/MigraineView.vue'
import ReportView from '../views/ReportView.vue'
import { applySeo } from '../composables/useHead'
import type { SeoMeta } from '../composables/useHead'

declare module 'vue-router' {
  interface RouteMeta {
    seo?: SeoMeta
    /** Tâche en plusieurs étapes : plein écran sur mobile, sans barre du bas. */
    task?: boolean
  }
}

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      name: 'stats',
      component: StatsView,
      meta: {
        seo: {
          title: 'Tableau de bord',
          description: 'Consultez vos statistiques de migraines : fréquence, intensité moyenne, médicaments efficaces et tendances sur 12 mois.',
          robots: 'index, follow',
          jsonLd: {
            '@context': 'https://schema.org',
            '@type': 'WebApplication',
            name: 'Migracount',
            url: 'https://migracount.aifedespaix.com/',
            description: 'Suivez vos crises de migraine, analysez vos déclencheurs et optimisez vos traitements avec Migracount, votre journal personnel de migraine synchronisé.',
            applicationCategory: 'HealthApplication',
            operatingSystem: 'Any (PWA)',
            inLanguage: 'fr-FR',
            isAccessibleForFree: true,
            offers: {
              '@type': 'Offer',
              price: '0',
              priceCurrency: 'EUR',
            },
            author: {
              '@type': 'Person',
              name: 'Aife',
            },
          },
        },
      },
    },
    {
      path: '/liste',
      name: 'liste',
      component: ListView,
      meta: {
        seo: {
          title: 'Mes crises',
          description: 'Retrouvez et gérez l’historique de toutes vos crises de migraine enregistrées dans Migracount.',
          robots: 'index, follow',
        },
      },
    },
    {
      path: '/catalogue',
      name: 'catalogue',
      component: CatalogView,
      meta: {
        seo: {
          title: 'Catalogue',
          description: 'Gérez vos médicaments, symptômes et déclencheurs dans Migracount.',
          robots: 'noindex, nofollow',
        },
      },
    },
    {
      path: '/settings',
      name: 'settings',
      component: SettingsView,
      meta: {
        seo: {
          title: 'Réglages',
          description: 'Personnalisez Migracount : thème, police, export et import de vos données.',
          robots: 'noindex, nofollow',
        },
      },
    },
    {
      path: '/profil',
      name: 'profil',
      component: ProfileView,
      meta: {
        seo: {
          title: 'Mon profil',
          description: 'Gerez votre compte Migracount : informations personnelles, statistiques et suppression de compte.',
          robots: 'noindex, nofollow',
        }
      }
    },
    {
      path: '/crise',
      name: 'crise',
      component: MigraineView,
      meta: {
        task: true,
        seo: {
          title: 'Saisie d’une crise',
          description: 'Notez une crise de migraine dans Migracount.',
          robots: 'noindex, nofollow',
        },
      },
    },
    {
      path: '/bilan',
      name: 'bilan',
      component: ReportView,
      meta: {
        task: true,
        seo: {
          title: 'Bilan pour le médecin',
          description: 'Préparez un bilan de vos migraines à montrer ou à envoyer à votre médecin.',
          robots: 'noindex, nofollow',
        },
      },
    },
    {
      path: '/medicament',
      name: 'medicament',
      component: MedicationView,
      meta: {
        task: true,
        seo: {
          title: 'Modifier un médicament',
          description: 'Modifiez la fiche d’un médicament de votre catalogue Migracount.',
          robots: 'noindex, nofollow',
        },
      },
    },
    {
      path: '/doublons',
      name: 'doublons',
      component: DuplicatesView,
      meta: {
        task: true,
        seo: {
          title: 'Crises en double',
          description: 'Comparez les copies d’une même crise et choisissez celle à garder.',
          robots: 'noindex, nofollow',
        },
      },
    },
    {
      path: '/fusion',
      name: 'fusion',
      component: CatalogMergeView,
      meta: {
        task: true,
        seo: {
          title: 'Fusionner des doublons',
          description: 'Réunissez les médicaments, symptômes ou déclencheurs notés sous plusieurs noms.',
          robots: 'noindex, nofollow',
        },
      },
    },
    {
      path: '/confidentialite/',
      name: 'confidentialite',
      component: ConfidentialiteView,
      meta: {
        seo: {
          title: 'Politique de confidentialité',
          description: 'Comment Migracount traite vos données de santé : stockage local par défaut, synchronisation optionnelle et vos droits RGPD.',
          robots: 'index, follow',
        },
      },
    },
    {
      path: '/mentions-legales/',
      name: 'mentions-legales',
      component: MentionsLegalesView,
      meta: {
        seo: {
          title: 'Mentions légales',
          description: 'Informations légales sur l’éditeur et l’hébergement de Migracount, application personnelle de suivi de migraine.',
          robots: 'index, follow',
        },
      },
    },
  ],
})

router.afterEach((to) => {
  if (to.meta.seo) {
    applySeo(to.meta.seo as SeoMeta, to.path)
  }
})
