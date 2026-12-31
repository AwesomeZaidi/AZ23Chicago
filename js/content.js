// Everything you'd want to change lives here.
export const site = {
  name: '23',
  photo: 'img/az.jpg',
  character: 'models/me.glb',
  intro: '23, from Chicago.',
  // Leave empty for the built-in score, or point at a track you have the rights to, e.g. 'audio/track.mp3'.
  music: '',
  // A track that takes over from the score as the projects come up. It starts muffled, as if through a wall, and opens up along the way.
  // Each step is [scroll position, how open from 0 (muffled) to 1 (clear), volume]. `loop` is where it picks up again (seconds) after it ends.
  // Lower `cutoff` (Hz) is more muffled. Leave `src` empty for none. Only use a track you have the rights to.
  mix: { src: 'audio/mix.mp3', cutoff: 420, loop: 28, steps: [
    [.35, 0, 0], [.4, 0, .45],                      // the egg comes into view
    [.658, 0, .45], [.668, .8, .68], [.7, .72, .66], // he breaks out of it
    [.722, .85, .72], [.733, 1, .84], [.765, 1, .8], // through the door
    [.785, 0, .42], [.93, 0, .42],                   // behind the films
    [.95, .5, .5], [1.06, .5, .5],                   // training
    [1.09, 1, .84], [1.2, 1, .84],                   // down the laser
    [1.25, 0, .42], [1.34, 0, .36],
  ] },
  dock: [['Techmade', 'https://techmade.co'], ['See Splyt', 'https://splyt.fit']],
  endNote: 'Forever grateful for everyone whose name is lit up here',
  endTitle: 'Still building. Still training.',
  endMain: ['Get Splyt', 'https://apps.apple.com/app/id6755893717'],
  links: [['Splyt', 'https://splyt.fit'], ['Writing', '/writing/'], ['Techmade', 'https://techmade.co'], ['Ghost Driver', 'https://autogripghost.com'], ['Instagram', 'https://www.instagram.com/23chicago__/'], ['Why I believe', 'https://medium.com/@az23chicago/why-i-believe-in-allah-%EF%B7%BB-60e1bdfd0efe']],
  grateful: ['Roomi', 'Navaid', 'Faisal', 'Maheen', 'Justis', 'Joe', 'Nicolai', 'Daniel', 'Jayce', 'Owen', 'Rondo', 'Abrar', 'Patrick', 'Ryan'],
};

// `at` is where each chapter begins. The whole scroll runs from 0 to 1.34.
// `show` is when its text is on screen.
export const chapters = [
  { title: 'From Chicago', text: 'Big companies, small startups, and things I make with friends.', at: 0.035, show: [0.05, 0.125] },
  { title: 'All code, no training', text: 'I put fitness off for years while I built software. Now I lift, box and train for triathlons.', at: 0.14, show: [0.16, 0.225] },
  { title: 'Where I’ve worked', text: 'I’m a senior engineer at a perpetual futures exchange. Before that: Lead Frontend Engineer on Apple’s AI Hub, team lead at Atlassian, and Livly in Chicago.', at: 0.24, show: [0.245, 0.29] },
  { title: 'What I’ve built', text: '', at: 0.39, show: null },
  { title: 'Behind the camera', text: 'I shoot and edit short films too. Scroll faster and they play faster.', at: 0.72, show: [0.728, 0.754] },
  { title: 'On your wrist', text: 'Splyt counts your reps from your Apple Watch. Keep scrolling and I’ll lift with you.', at: 0.94, show: [0.955, 1.062] },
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
  { title: 'The red gym', kind: 'Gym film', text: 'Bench, shoulders and a flag on the wall.', src: 'films/redgym.mp4', poster: 'films/redgym.jpg', aspect: 1.778 },
];
