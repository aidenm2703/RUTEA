export const photos = {
  forest: { src: '/media/bosque.jpg', title: 'Bosque junto al agua en Tortuguero', author: 'David Stanley',
    source: 'https://www.flickr.com/photos/davidstanleytravel/54766224375/', license: 'https://creativecommons.org/licenses/by/4.0/' },
  volcano: { src: '/media/arenal.jpg', title: 'Volcán Arenal', author: 'David Stanley',
    source: 'https://www.flickr.com/photos/davidstanleytravel/54768180266/', license: 'https://creativecommons.org/licenses/by/4.0/' },
  national: { src: '/media/museo-nacional.jpg', title: 'Museo Nacional de Costa Rica', author: 'David Stanley',
    source: 'https://www.flickr.com/photos/davidstanleytravel/54753612603/', license: 'https://creativecommons.org/licenses/by/4.0/' },
  jade: { src: '/media/museo-jade.jpg', title: 'Interior del Museo del Jade', author: 'Rodtico21',
    source: 'https://www.flickr.com/photos/44979762@N03/15301498005/', license: 'https://creativecommons.org/licenses/by-sa/2.0/' },
  sloth: { src: '/media/perezoso.jpg', title: 'Perezoso en Costa Rica', author: 'David Stanley',
    source: 'https://www.flickr.com/photos/davidstanleytravel/54767455089/', license: 'https://creativecommons.org/licenses/by/4.0/' },
  ginger: { src: '/media/jengibre.jpg', title: 'Flor de jengibre rojo', author: 'David Stanley',
    source: 'https://www.flickr.com/photos/davidstanleytravel/54772835125/', license: 'https://creativecommons.org/licenses/by/4.0/' },
  beach: { src: '/media/manuel-antonio.jpg', title: 'Playa Espadilla Sur, Manuel Antonio', author: 'David Stanley',
    source: 'https://www.flickr.com/photos/davidstanleytravel/54848435101/', license: 'https://creativecommons.org/licenses/by/4.0/' },
  sphere: { src: '/media/esfera-diquis.jpg', title: 'Esfera precolombina de Costa Rica', author: 'David Stanley',
    source: 'https://www.flickr.com/photos/davidstanleytravel/54848201475/', license: 'https://creativecommons.org/licenses/by/4.0/' },
}

const catalogPhotos = {
  'sitio-museo-finca-6-palmar-sur-de-osa': {
    src: '/media/finca-6.jpg',
    title: 'Esferas del Diquís en su ubicación original, Sitio Arqueológico Finca 6',
    author: 'Diego Padilla Durán y Mario Roberto Durán Ortiz',
    source: 'https://commons.wikimedia.org/wiki/File:Diquis_Stone_Spheres_in_situ_Finca_6_CR_12_2020.jpg',
    license: 'https://creativecommons.org/licenses/by-sa/4.0/',
  },
  'el-avion-manuel-antonio': {
    src: '/media/el-avion.jpg',
    title: 'Avión C-123 del restaurante El Avión, Manuel Antonio',
    author: 'Steve Knight',
    source: 'https://commons.wikimedia.org/wiki/File:54-0663_Fairchild_C-123K_Provider,_Manuel_Antonio,_Costa_Rica.jpg',
    license: 'https://creativecommons.org/licenses/by/4.0/',
  },
  'osm-way-371504082': {
    src: '/media/parque-de-la-paz.jpg',
    title: 'Lago del Parque de la Paz, San José',
    author: 'Ll1324',
    source: 'https://commons.wikimedia.org/wiki/File:El_lago_del_parque_de_la_paz.jpg',
    license: 'https://creativecommons.org/publicdomain/zero/1.0/',
  },
  'museo-nacional-san-jose': photos.national,
  'manuel-antonio': photos.beach,
  tortuguero: photos.forest,
}

export function catalogPhoto(slug) {
  return Object.hasOwn(catalogPhotos, slug) ? catalogPhotos[slug] : null
}

export function referencePhotoForPlace(place) {
  const photo = place?.category === 'culture' ? photos.national
    : place?.category === 'restaurant' ? photos.ginger
      : place?.category === 'lodging' ? photos.beach : photos.forest
  return { ...photo, isReference: true }
}

const normalize = (text) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

const dishes = [
  { label: 'Olla de carne', pattern: /\bolla de carne\b/, photo: {
    src: '/media/olla-de-carne.jpg',
    source: 'https://commons.wikimedia.org/wiki/File:Olla_de_carne.jpg',
    license: 'https://creativecommons.org/licenses/by-sa/3.0/',
    author: 'Rodtico21',
  } },
  { label: 'Mogambos', pattern: /\bmogambos?\b/ },
]

export function findDish(search) {
  return dishes.find(({ pattern }) => pattern.test(normalize(search)))
}
