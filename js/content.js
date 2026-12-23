// Everything you'd want to change lives here.
export const site = {
  name: 'Asim Zaidi',
  photo: 'img/az.jpg',
  character: 'models/asim.glb',
  intro: 'Asim Zaidi is an engineer and builder from Chicago.',
  // Leave empty for the built-in score, or point at a track you have the rights to, e.g. 'audio/track.mp3'.
  music: '',
  dock: [['Techmade', 'https://techmade.co'], ['See Splyt', 'https://splyt.fit']],
  endNote: 'Forever grateful for everyone whose name is lit up here',
  endTitle: 'Still building. Still training.',
  endMain: ['Get Splyt', 'https://apps.apple.com/app/id6755893717'],
  links: [['Splyt', 'https://splyt.fit'], ['Techmade', 'https://techmade.co'], ['Ghost Driver', 'https://autogripghost.com'], ['Instagram', 'https://www.instagram.com/23chicago__/'], ['Why I believe', 'https://medium.com/@az23chicago/why-i-believe-in-allah-%EF%B7%BB-60e1bdfd0efe']],
  grateful: ['Roomi', 'Navaid', 'Faisal', 'Maheen', 'Justis', 'Joe', 'Nicolai', 'Daniel', 'Jayce', 'Owen', 'Rondo', 'Abrar', 'Patrick', 'Ryan'],
};

// `at` is where each chapter begins. The whole scroll runs from 0 to 1.2.
// `show` is when its text is on screen.
export const chapters = [
  { title: 'Engineer and builder', text: 'Big companies, small startups, and things I make with friends.', at: 0.035, show: [0.05, 0.125] },
  { title: 'All code, no training', text: 'I put fitness off for years while I built software. Now I lift, box and train for triathlons.', at: 0.14, show: [0.16, 0.225] },
  { title: 'Where I’ve worked', text: 'I’m a senior engineer at a perpetual futures exchange. Before that: Lead Frontend Engineer on Apple’s AI Hub, team lead at Atlassian, and Livly in Chicago.', at: 0.24, show: [0.245, 0.29] },
  { title: 'What I’ve built', text: '', at: 0.39, show: null },
  { title: 'Behind the camera', text: 'I shoot and edit short films too. Scroll faster and they play faster.', at: 0.72, show: [0.728, 0.754] },
  { title: 'On your wrist', text: 'Splyt is where the code and the training meet. It’s on the App Store for iPhone and Apple Watch.', at: 0.94, show: [0.955, 1.05] },
  { title: 'What’s next', text: '', at: 1.09, show: null },
];

export const places = ['Apple', 'Atlassian', 'Livly', 'Perpetual futures exchange', 'Techmade'];

// `art` picks the drawing on the card (see cards.js). Leave `url` empty for no link.
export const projects = [
  { title: 'Splyt', kind: 'Co-founder, product and Apple Watch', text: 'A strength training tracker that counts your reps from your wrist.', url: 'https://splyt.fit', action: 'Visit splyt.fit', color: '#ff5a3c', art: 'splyt' },
  { title: 'Ghost Driver', kind: 'Creator, hardware', text: 'An idea I came up with while not driving my Tesla.', url: 'https://autogripghost.com', action: 'See it', color: '#8fa4ff', art: 'ghost' },
  { title: 'Techmade', kind: 'Founder, studio and blog', text: 'Websites, apps and programming writing, made with friends.', url: 'https://techmade.co', action: 'Visit techmade.co', color: '#e9e6df', art: 'techmade' },
  { title: 'C360 at Atlassian', kind: 'Team lead, internal analytics', text: 'One view of every customer, built with the Head of Data and the CRO.', url: '', color: '#4f9bff', art: 'c360' },
];

// Four films, silent. `aspect` is width over height. The picture on the big screen and the full film are the same file.
export const films = [
  { title: 'The bikes', kind: 'Short film', text: 'Two kids, two bikes and a neighborhood in the fall.', src: 'films/bikes.mp4', poster: 'films/bikes.jpg', aspect: 2.388 },
  { title: 'Graduation day', kind: 'Short film', text: 'Cap, gown and no idea what comes tomorrow.', src: 'films/graduation.mp4', poster: 'films/graduation.jpg', aspect: 1.333 },
  { title: 'Baptism Sunday', kind: 'Short film', text: 'One Sunday in December, from the back row to the water.', src: 'films/baptism.mp4', poster: 'films/baptism.jpg', aspect: 1.778 },
  { title: 'Chest and arms', kind: 'Gym film', text: 'An empty gym, a barbell and one lifter.', src: 'films/gym.mp4', poster: 'films/gym.jpg', aspect: 0.5625 },
];
