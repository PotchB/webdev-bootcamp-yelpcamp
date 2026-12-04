const express = require('express');
const path = require('path');
const mongoose = require('mongoose');
const ejsMate = require('ejs-mate');
const Campground = require('./models/campground');
const methodOverride = require('method-override');
const ExpressError = require('./utils/ExpressError');
const catchAsync = require('./utils/catchAsync');
const Joi = require('joi');

mongoose.connect('mongodb://yelpcampdbadmin:secret@localhost:27017/yelp-camp');

const db = mongoose.connection;
db.on("error", console.error.bind(console, "connection error:"));
db.once("open", () => {
    console.log("Database connected");
});

const app = express();

app.engine('ejs', ejsMate);
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'))

app.use(express.urlencoded({ extended: true }))
app.use(methodOverride('_method'))

const validateCampground = (req, res, next) => {
    // Define JOI schema
    // This is not our Mongoose schema. This schema is going to validate our data before we even attempt to save it with Mongoose, before we involve Mongoose at all. 
    const campgroundSchema = Joi.object({
        campground: Joi.object({
            title: Joi.string().required(),
            image: Joi.string(),
            price: Joi.number().min(0).required(),
            description: Joi.string(),
            location: Joi.string()
        }).required() 
    })
    const { error } = campgroundSchema.validate(req.body);
    if (error) {
        const msg = error.details.map(el => el.message).join(', ')
        throw new ExpressError(msg, 400)
    } else {
        next();
    }
}

app.get('/', (req, res) => {
    res.render('home')
})

app.get('/campgrounds', catchAsync(async (req, res) => {
    const campgrounds = await Campground.find({});
    res.render('campgrounds/index', { campgrounds })
}))

app.get('/campgrounds/new', (req, res) => {
    res.render('campgrounds/new')
})

app.post('/campgrounds', validateCampground, catchAsync(async (req, res, next) => {
    const campground = new Campground(req.body.campground);
    await campground.save();
    res.redirect(`/campgrounds/${campground._id}`)
}))

app.get('/campgrounds/:id', catchAsync(async (req, res) => {
    const campground = await Campground.findById(req.params.id);
    if (!campground) {
        throw new ExpressError('Campground not found', 404);
    }
    res.render('campgrounds/show', { campground })
}))

app.get('/campgrounds/:id/edit', catchAsync(async (req, res) => {
    const campground = await Campground.findById(req.params.id);
    res.render('campgrounds/edit', { campground })
}))

app.put('/campgrounds/:id', validateCampground, catchAsync(async (req, res) => {
    const updatedCampground = await Campground.findByIdAndUpdate(req.params.id, req.body.campground, { returnDocument: 'after', runValidators: true });
    res.redirect(`/campgrounds/${updatedCampground._id}`)
}))

app.delete('/campgrounds/:id', catchAsync(async (req, res) => {
    const toDelete = await Campground.findByIdAndDelete(req.params.id)
    res.redirect('/campgrounds')
}))

// For routes that doesn't exist
app.all('/{*path}', (req, res, next) => {
    return next(new ExpressError('Page Not Found', 404))
})

app.use((err, req, res, next) => {
    if (err.name === 'CastError' || err.name === 'ValidationError') {
        err = new ExpressError(err.message, 400);
    }
    const { statusCode = 500 } = err;
    if (!err.message) err.message = 'Something went wrong';
    res.status(statusCode).render('error', { err });
})

app.listen(3000, () => {
    console.log('Serving on port 3000')
})