use sha2::{Digest,Sha256};use std::io::Read;
fn main(){let mut s=Vec::new();std::io::stdin().read_to_end(&mut s).unwrap();let h=Sha256::digest(&s);
 for b in h{print!("{:02x}",b)}println!("  -");}
