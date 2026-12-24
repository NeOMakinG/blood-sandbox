use std::io::BufRead;
fn main(){let pat=std::env::args().nth(1).expect("pattern");let re=regex::Regex::new(&pat).unwrap();
 for (i,l) in std::io::stdin().lock().lines().enumerate(){let l=l.unwrap();if let Some(m)=re.find(&l){println!("{}:{}:[{}] {}",i+1,m.start(),m.as_str(),l);}}}
