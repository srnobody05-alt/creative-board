
const express = require('express');
const multer = require('multer');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const app = express();
const PORT = 3000;

app.use(express.json());
app.use(express.static('public'));
app.use('/uploads', express.static('uploads'));

const db = new sqlite3.Database('db.sqlite');
db.serialize(()=>{
  db.run(`CREATE TABLE IF NOT EXISTS images (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    filename TEXT,
    title TEXT,
    tags TEXT,
    category TEXT,
    rating REAL DEFAULT 0,
    votes INTEGER DEFAULT 0
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS comments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    image_id INTEGER,
    text TEXT,
    FOREIGN KEY(image_id) REFERENCES images(id)
  )`);
});

const storage = multer.diskStorage({
  destination: 'uploads/',
  filename: (req, file, cb) => { cb(null, Date.now() + path.extname(file.originalname)) }
});
const upload = multer({ storage });

app.post('/upload', upload.single('image'), (req,res)=>{
  const {title,tags,category} = req.body;
  db.run('INSERT INTO images(filename,title,tags,category) VALUES(?,?,?,?)',
    [req.file.filename, title, tags||'', category||''], function(err){
      if(err) return res.status(500).json({error:err});
      res.json({success:true, id:this.lastID});
  });
});

app.get('/images', (req,res)=>{
  db.all('SELECT * FROM images', [], (err, rows)=>{ res.json(rows); });
});

app.post('/rate', (req,res)=>{
  const {id,value} = req.body;
  db.get('SELECT rating,votes FROM images WHERE id=?',[id],(err,row)=>{
    if(!row) return res.status(404).json({error:'Not found'});
    const newRating = (row.rating*row.votes + value)/(row.votes+1);
    const newVotes = row.votes+1;
    db.run('UPDATE images SET rating=?, votes=? WHERE id=?',[newRating,newVotes,id]);
    res.json({success:true,rating:newRating});
  });
});

app.post('/comment', (req,res)=>{
  const {id,text} = req.body;
  db.run('INSERT INTO comments(image_id,text) VALUES(?,?)',[id,text],function(err){
    if(err) return res.status(500).json({error:err});
    res.json({success:true,id:this.lastID});
  });
});

app.get('/comments/:id', (req,res)=>{
  db.all('SELECT * FROM comments WHERE image_id=?',[req.params.id],(err,rows)=>{
    res.json(rows);
  });
});

app.listen(PORT, ()=>console.log(`Server running at http://localhost:${PORT}`));
