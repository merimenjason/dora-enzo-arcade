// Lend Me Your Thunder: one door for every light that can fill the screen: the flash on the land, the flash in the sky, the glow of a beast
// that has been struck. Two rises in any stretch of a little over a second, one with the gentle setting, whatever asks for more.
export class Light {
  /** light on the land, and in the sky, 0 to 1 */ land = 0;
  sky = 0;
  /** the skeleton of a beast: how much it may shine */ bone = 0;
  gentle = false;
  asked = 0;
  given = 0;
  private toLand = 0;
  private toSky = 0;
  private rises: number[] = [];
  private t = 0;
  /** how long a second is here: longer, so that what glows after it still counts with it */
  private static WINDOW = 1.15;
  get full() {
    this.rises = this.rises.filter((r) => this.t - r < Light.WINDOW);
    return this.rises.length >= (this.gentle ? 1 : 2);
  }
  /** ask for a flash. `must` is kept for the ones that everything has been leading up to: it waits its turn instead of being dropped */
  ask(land: number, sky = land) {
    this.asked++;
    if (this.gentle) {
      land *= 0.22;
      sky *= 0.22;
    }
    // two that come together are one
    if (this.toLand || this.toSky) {
      this.toLand = Math.max(this.toLand, land);
      this.toSky = Math.max(this.toSky, sky);
      return true;
    }
    if (this.full) return false;
    // a small change is not a flash
    if (land > this.land + 0.05 || sky > this.sky + 0.05) {
      this.rises.push(this.t);
      this.given++;
    }
    this.toLand = Math.max(this.toLand, land);
    this.toSky = Math.max(this.toSky, sky);
    return true;
  }
  tick(dt: number) {
    this.t += dt;
    const up = this.gentle ? 5 : 40,
      k = (r: number) => Math.exp(-r * dt);
    if (this.toLand) {
      this.land = Math.min(this.toLand, this.land + up * dt);
      if (this.land >= this.toLand - 1e-3) this.toLand = 0;
    } else this.land *= k(this.gentle ? 1.8 : 3.8);
    if (this.toSky) {
      this.sky = Math.min(this.toSky, this.sky + up * dt);
      if (this.sky >= this.toSky - 1e-3) this.toSky = 0;
    } else this.sky *= k(this.gentle ? 1.4 : 2.6);
  }
}
