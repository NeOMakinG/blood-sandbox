use std::io::BufRead;
fn main(){let col:usize=std::env::args().nth(1).and_then(|a|a.parse().ok()).unwrap_or(2);
 let (mut sum,mut n,mut mn,mut mx)=(0.0f64,0u32,f64::MAX,f64::MIN);
 for (i,l) in std::io::stdin().lock().lines().enumerate(){if i==0{continue;}let l=l.unwrap();
  if let Some(f)=l.split(',').nth(col){if let Ok(v)=f.trim().parse::<f64>(){sum+=v;n+=1;mn=mn.min(v);mx=mx.max(v);}}}
 println!("n={} sum={:.3} mean={:.6} min={} max={} sqrt_sum={:.6}",n,sum,sum/n as f64,mn,mx,sum.sqrt());}
