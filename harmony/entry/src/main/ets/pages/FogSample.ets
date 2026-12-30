import { fogAlpha } from '../core/Mist';

// The same fictional street plan makes opacity and width comparable without
// requesting map tiles or exposing the user's location in the picker.
@Component
export struct FogSample {
  @Require @Prop @Watch('paintFog') white: boolean = false;
  @Require @Prop @Watch('paintFog') heavy: boolean = false;
  @Prop @Watch('paintFog') transparency: number = 2;
  @Require @Prop @Watch('paintFog') pathWidth: number = 1;
  @Require @Prop @Watch('paintCity') dark: boolean = false;
  private city = new CanvasRenderingContext2D(new RenderingContextSettings(true));
  private fog = new CanvasRenderingContext2D(new RenderingContextSettings(true));

  private paintCity(): void {
    const c = this.city;
    if (!c.width || !c.height) return;
    c.save();
    c.scale(c.width / 100, c.height / 80);
    c.fillStyle = this.dark ? '#344B62' : '#A5B9CD';
    c.fillRect(0, 0, 100, 80);
    c.save();
    c.translate(32, 40);
    c.rotate(-0.38);
    c.fillStyle = this.dark ? '#286459' : '#58C390';
    c.fillRect(-34, -39, 34, 24);
    c.fillRect(17, 21, 34, 25);
    c.fillRect(-34, 9, 17, 24);
    c.fillStyle = this.dark ? '#536C88' : '#EDF4F9';
    for (let i = -5; i <= 5; i++) {
      c.fillRect(17 * i, -80, 2, 160);
      c.fillRect(-80, 12 * i - 3, 160, 2);
    }
    c.restore();

    c.beginPath();
    c.moveTo(73, -8);
    c.bezierCurveTo(17, 32, 92, 45, 39, 89);
    c.strokeStyle = this.dark ? '#154778' : '#359DF7';
    c.lineWidth = 19;
    c.stroke();
    c.beginPath();
    c.moveTo(-4, 62);
    c.bezierCurveTo(32, 67, 39, 26, 104, 22);
    c.moveTo(4, -5);
    c.lineTo(42, 86);
    c.moveTo(71, -5);
    c.lineTo(109, 71);
    c.strokeStyle = this.dark ? '#A2B6CA' : '#FFFFFF';
    c.lineWidth = 5;
    c.stroke();
    c.restore();
  }

  private paintFog(): void {
    const c = this.fog;
    if (!c.width || !c.height) return;
    c.clearRect(0, 0, c.width, c.height);
    c.save();
    c.scale(c.width / 100, c.height / 80);
    c.fillStyle = this.white ? '#FFFFFF' : '#09182C';
    c.globalAlpha = fogAlpha(this.heavy, this.transparency) / 255;
    c.fillRect(0, 0, 100, 80);
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'destination-out';
    c.lineCap = 'round';
    c.lineWidth = [12, 17, 26][this.pathWidth];
    c.beginPath();
    c.moveTo(-8, 62);
    c.bezierCurveTo(32, 67, 39, 28, 76, 27);
    c.stroke();
    c.restore();

    c.beginPath();
    c.arc(c.width * 0.76, c.height * 27 / 80, 5, 0, 2 * Math.PI);
    c.fillStyle = '#006AFF';
    c.fill();
    c.strokeStyle = '#FFFFFF';
    c.lineWidth = 2;
    c.stroke();
  }

  build() {
    Stack() {
      Canvas(this.city).width('100%').height('100%').onReady(() => this.paintCity())
      Canvas(this.fog).width('100%').height('100%').onReady(() => this.paintFog())
    }.width('100%').height('100%')
  }
}
