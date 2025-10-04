'use client';

export default function Hero() {
  return (
    <section className="hero-wrap">
      <div className="hero-inner glass">
        <div className="hero-badge">New</div>
        <h1 className="hero-title text-center">
          Sağlıklı Şehirler ve Yerleşimler İçin Veri Odaklı Çözümler
        </h1>
        <p className="hero-sub text-center">
          Interaktif harita ve veri katmanlarıyla şehir planlamasını görünür kıl.
        </p>
        <div className="hero-cta" style={{ justifyContent: 'center' }}>
          <a href="#map" className="btn-primary">Haritayı Keşfet</a>
      
        </div>
      </div>
      <div className="hero-arc" />
      <div className="hero-stripes" />
    </section>
  );
}
