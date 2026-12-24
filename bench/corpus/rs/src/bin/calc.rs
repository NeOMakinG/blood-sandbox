use std::io::BufRead;
struct P<'a>{s:&'a [u8],i:usize}
impl<'a> P<'a>{
 fn ws(&mut self){while self.i<self.s.len()&&self.s[self.i]==b' '{self.i+=1}}
 fn pk(&mut self)->u8{self.ws();*self.s.get(self.i).unwrap_or(&0)}
 fn expr(&mut self)->Result<f64,String>{let mut v=self.term()?;loop{match self.pk(){b'+'=>{self.i+=1;v+=self.term()?}b'-'=>{self.i+=1;v-=self.term()?}_=>return Ok(v)}}}
 fn term(&mut self)->Result<f64,String>{let mut v=self.pow()?;loop{match self.pk(){b'*'=>{self.i+=1;v*=self.pow()?}b'/'=>{self.i+=1;let d=self.pow()?;if d==0.0{return Err("div by zero".into())}v/=d}_=>return Ok(v)}}}
 fn pow(&mut self)->Result<f64,String>{let b=self.atom()?;if self.pk()==b'^'{self.i+=1;let e=self.pow()?;Ok(b.powf(e))}else{Ok(b)}}
 fn atom(&mut self)->Result<f64,String>{match self.pk(){
  b'('=>{self.i+=1;let v=self.expr()?;if self.pk()!=b')'{return Err("expected )".into())}self.i+=1;Ok(v)}
  b'-'=>{self.i+=1;Ok(-self.atom()?)}
  c if c.is_ascii_digit()||c==b'.'=>{let st=self.i;while self.i<self.s.len()&&(self.s[self.i].is_ascii_digit()||self.s[self.i]==b'.'){self.i+=1}
   std::str::from_utf8(&self.s[st..self.i]).unwrap().parse().map_err(|_|"bad number".to_string())}
  c if c.is_ascii_alphabetic()=>{let st=self.i;while self.i<self.s.len()&&self.s[self.i].is_ascii_alphabetic(){self.i+=1}
   let name=std::str::from_utf8(&self.s[st..self.i]).unwrap().to_string();if self.pk()!=b'('{return Err("expected (".into())}self.i+=1;let v=self.expr()?;if self.pk()!=b')'{return Err("expected )".into())}self.i+=1;
   match name.as_str(){"sqrt"=>Ok(v.sqrt()),"abs"=>Ok(v.abs()),"floor"=>Ok(v.floor()),_=>Err(format!("unknown fn {name}"))}}
  _=>Err("unexpected".into())}}}
fn main(){for l in std::io::stdin().lock().lines(){let l=l.unwrap();let mut p=P{s:l.as_bytes(),i:0};
 match p.expr(){Ok(v)=>println!("{} = {}",l,v),Err(e)=>println!("{} -> error: {}",l,e)}}}
