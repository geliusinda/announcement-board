import express from 'express';
import { PrismaClient } from './generated/prisma/index.js';

const app = express();
const prisma = new PrismaClient();
const PORT = 3000;
const PER_PAGE = 10;

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static('public'));
app.set('view engine', 'ejs');

const categoryLabels = {
  sale: 'Продаж',
  service: 'Послуги',
  job: 'Робота',
  other: 'Інше'
};

const makePageLink = (page, search, sort) => {
  const params = new URLSearchParams();

  params.set('page', page);

  if (search) {
    params.set('search', search);
  }

  if (sort) {
    params.set('sort', sort);
  }

  return `/?${params.toString()}`;
};

const validateForm = (values) => {
  const errors = {};
  const categories = ['sale', 'service', 'job', 'other'];

  if (!categories.includes(values.category)) {
    errors.category = 'Оберіть категорію';
  }

  if (!values.title || values.title.trim().length < 5) {
    errors.title = 'Назва має бути не менше 5 символів';
  } else if (values.title.trim().length > 100) {
    errors.title = 'Назва не повинна перевищувати 100 символів';
  }

  if (!values.description || values.description.trim().length < 10) {
    errors.description = 'Опис має бути не менше 10 символів';
  }

  if (!values.price || Number.isNaN(Number(values.price)) || Number(values.price) <= 0) {
    errors.price = 'Ціна має бути додатним числом';
  }

  if (!values.contactInfo || values.contactInfo.trim().length < 5) {
    errors.contactInfo = 'Контактна інформація має бути не менше 5 символів';
  }

  return errors;
};

app.get('/', async (req, res, next) => {
  try {
    const search = String(req.query.search || '').trim();
    const sort = req.query.sort === 'oldest' ? 'oldest' : 'newest';
    const currentPage = Math.max(Number(req.query.page) || 1, 1);

    const orderBy = {
      createdAt: sort === 'oldest' ? 'asc' : 'desc'
    };

    let announcements = [];
    let total = 0;

    if (search) {
      const allAnnouncements = await prisma.announcement.findMany({
        orderBy
      });

      const filtered = allAnnouncements.filter((item) =>
        item.title.toLowerCase().includes(search.toLowerCase())
      );

      total = filtered.length;

      announcements = filtered.slice(
        (currentPage - 1) * PER_PAGE,
        currentPage * PER_PAGE
      );
    } else {
      const where = {};

      announcements = await prisma.announcement.findMany({
        where,
        orderBy,
        skip: (currentPage - 1) * PER_PAGE,
        take: PER_PAGE
      });

      total = await prisma.announcement.count({ where });
    }

    res.render('index', {
      announcements,
      categoryLabels,
      search,
      sort,
      currentPage,
      totalPages: Math.ceil(total / PER_PAGE),
      makePageLink
    });
  } catch (error) {
    next(error);
  }
});

app.get('/announcements', (req, res) => {
  res.render('new', {
    errors: {},
    values: {}
  });
});

app.post('/announcements', async (req, res, next) => {
  try {
    const values = req.body;
    const errors = validateForm(values);

    if (Object.keys(errors).length > 0) {
      return res.status(422).render('new', {
        errors,
        values
      });
    }

    const announcement = await prisma.announcement.create({
      data: {
        title: values.title.trim(),
        description: values.description.trim(),
        price: Number(values.price),
        category: values.category,
        contactInfo: values.contactInfo.trim()
      }
    });

    res.redirect(`/announcements/${announcement.id}`);
  } catch (error) {
    next(error);
  }
});

app.get('/announcements/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id)) {
      return res.status(404).render('404', {
        message: 'Оголошення не знайдено'
      });
    }

    const announcement = await prisma.announcement.findUnique({
      where: { id }
    });

    if (!announcement) {
      return res.status(404).render('404', {
        message: 'Оголошення не знайдено'
      });
    }

    res.render('announcement', {
      announcement,
      categoryLabels
    });
  } catch (error) {
    next(error);
  }
});

app.delete('/announcements/:id', async (req, res, next) => {
  try {
    await prisma.announcement.delete({
      where: {
        id: Number(req.params.id)
      }
    });

    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

app.use((req, res) => {
  res.status(404).render('404', {
    message: 'Сторінку не знайдено'
  });
});

app.use((error, req, res, next) => {
  console.error(error);
  res.status(500).render('error');
});

app.listen(PORT, () => {
  console.log(`Server running: http://localhost:${PORT}`);
});