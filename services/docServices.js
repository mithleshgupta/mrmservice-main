const pool = require('../config/database');
const { PutObjectCommand, DeleteObjectCommand, GetObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const s3Client = require('../config/s3');
require('dotenv').config();

const BUCKET_NAME = process.env.S3_BUCKET_NAME;

class DocService {
    async getDocumentTypes() {
        const query = 'SELECT id, name FROM document_types';
        const result = await pool.query(query);
        return result.rows;
    }

    async createDocumentWithMedia({
        user_id,
        type_id,
        name,
        date,
        keywords,
        notes,
        files
    }) {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            console.log('[CREATE DOC] Received keywords:', keywords, 'Type:', typeof keywords);
            
            // Handle keywords properly
            if (!keywords || keywords === '' || (Array.isArray(keywords) && keywords.length === 0)) {
                keywords = [];
            } else if (typeof keywords === 'string') {
                try {
                    keywords = JSON.parse(keywords);
                } catch (e) {
                    keywords = keywords.split(',').map(k => k.trim()).filter(k => k.length > 0);
                }
            } else if (!Array.isArray(keywords)) {
                keywords = [];
            }
            
            console.log('[CREATE DOC] Processed keywords:', keywords);

            // Insert document
            const docQuery = `
                INSERT INTO documents (user_id, type_id, name, date, keywords, notes)
                VALUES ($1, $2, $3, $4, $5, $6)
                RETURNING id
            `;
            const docResult = await client.query(docQuery, [user_id, type_id, name, date, JSON.stringify(keywords), notes]);
            const documentId = docResult.rows[0].id;

            // Upload files to S3 and store references
            for (const file of files) {
                const s3Key = `documents/${user_id}/${Date.now()}_${file.originalname}`;
                
                const uploadParams = {
                    Bucket: BUCKET_NAME,
                    Key: s3Key,
                    Body: file.buffer,
                    ContentType: file.mimetype,
                };

                await s3Client.send(new PutObjectCommand(uploadParams));

                // Store file reference in database
                const mediaQuery = `
                    INSERT INTO document_media (document_id, s3_key, file_name, file_type, file_size)
                    VALUES ($1, $2, $3, $4, $5)
                `;
                await client.query(mediaQuery, [documentId, s3Key, file.originalname, file.mimetype, file.size]);
            }

            await client.query('COMMIT');
            return { message: 'Document and all media saved successfully.' };
        } catch (err) {
            await client.query('ROLLBACK');
            throw new Error(`Error uploading document: ${err.message}`);
        } finally {
            client.release();
        }
    }

    async getDocumentsByUserId(user_id) {
        console.log('Fetching documents for user IN SERVICES:', user_id);
        if (!user_id) {
            throw new Error('User ID is required to fetch documents.');
        }

        const query = `
            SELECT d.*, 
                   json_agg(json_build_object(
                       'id', dm.id,
                       's3_key', dm.s3_key,
                       'file_name', dm.file_name,
                       'file_type', dm.file_type,
                       'file_size', dm.file_size,
                       'created_at', dm.created_at
                   )) FILTER (WHERE dm.id IS NOT NULL) as document_media
            FROM documents d
            LEFT JOIN document_media dm ON d.id = dm.document_id
            WHERE d.user_id = $1
            GROUP BY d.id
        `;
        const result = await pool.query(query, [user_id]);

        // Generate signed URLs for each media file
        console.log('[GET DOCS] Generating signed URLs for', result.rows.length, 'documents');
        for (const doc of result.rows) {
            // Parse keywords from JSON string to array
            if (doc.keywords && typeof doc.keywords === 'string') {
                try {
                    doc.keywords = JSON.parse(doc.keywords);
                } catch (e) {
                    doc.keywords = [];
                }
            }
            
            if (doc.document_media) {
                for (const media of doc.document_media) {
                    if (media.s3_key) {
                        const command = new GetObjectCommand({ Bucket: BUCKET_NAME, Key: media.s3_key });
                        media.file_url = await getSignedUrl(s3Client, command, { expiresIn: 3600 });
                        console.log('[GET DOCS] Generated file_url for:', media.s3_key);
                    }
                }
            }
        }

        return result.rows;
    }

    async getDocumentsByTypeId(type_id, user_id) {
        const query = `
            SELECT d.*, 
                   json_agg(json_build_object(
                       'id', dm.id,
                       's3_key', dm.s3_key,
                       'file_name', dm.file_name,
                       'file_type', dm.file_type,
                       'file_size', dm.file_size,
                       'created_at', dm.created_at
                   )) FILTER (WHERE dm.id IS NOT NULL) as document_media
            FROM documents d
            LEFT JOIN document_media dm ON d.id = dm.document_id
            WHERE d.type_id = $1 AND d.user_id = $2
            GROUP BY d.id
        `;
        const result = await pool.query(query, [type_id, user_id]);

        // Generate signed URLs
        for (const doc of result.rows) {
            // Parse keywords from JSON string to array
            if (doc.keywords && typeof doc.keywords === 'string') {
                try {
                    doc.keywords = JSON.parse(doc.keywords);
                } catch (e) {
                    doc.keywords = [];
                }
            }
            
            if (doc.document_media) {
                for (const media of doc.document_media) {
                    if (media.s3_key) {
                        const command = new GetObjectCommand({ Bucket: BUCKET_NAME, Key: media.s3_key });
                        media.file_url = await getSignedUrl(s3Client, command, { expiresIn: 3600 });
                    }
                }
            }
        }

        return result.rows;
    }

    async updateDocumentWithMedia({
        document_id,
        user_id,
        type_id,
        name,
        date,
        keywords,
        notes,
        files
    }) {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            console.log('[UPDATE DOC] Received keywords:', keywords, 'Type:', typeof keywords);
            
            // Handle keywords properly - same as create function
            if (!keywords || keywords === '' || (Array.isArray(keywords) && keywords.length === 0)) {
                keywords = [];
            } else if (typeof keywords === 'string') {
                try {
                    keywords = JSON.parse(keywords);
                } catch (e) {
                    keywords = keywords.split(',').map(k => k.trim()).filter(k => k.length > 0);
                }
            } else if (!Array.isArray(keywords)) {
                keywords = [];
            }
            
            console.log('[UPDATE DOC] Processed keywords:', keywords);

            const updateQuery = `
                UPDATE documents
                SET type_id = $1, name = $2, date = $3, keywords = $4, notes = $5, updated_at = CURRENT_TIMESTAMP
                WHERE id = $6 AND user_id = $7
            `;
            const result = await client.query(updateQuery, [type_id, name, date, JSON.stringify(keywords), notes, document_id, user_id]);

            if (result.rowCount === 0) throw new Error('Document not found or unauthorized.');

            if (files && files.length > 0) {
                for (const file of files) {
                    const s3Key = `documents/${user_id}/${Date.now()}_${file.originalname}`;
                    
                    const uploadParams = {
                        Bucket: BUCKET_NAME,
                        Key: s3Key,
                        Body: file.buffer,
                        ContentType: file.mimetype,
                    };

                    await s3Client.send(new PutObjectCommand(uploadParams));

                    const mediaQuery = `
                        INSERT INTO document_media (document_id, s3_key, file_name, file_type, file_size)
                        VALUES ($1, $2, $3, $4, $5)
                    `;
                    await client.query(mediaQuery, [document_id, s3Key, file.originalname, file.mimetype, file.size]);
                }
            }

            await client.query('COMMIT');
            return { message: 'Document and media updated successfully.' };
        } catch (err) {
            await client.query('ROLLBACK');
            throw new Error(`Error updating document: ${err.message}`);
        } finally {
            client.release();
        }
    }

    async getDocumentById(document_id, user_id) {
        const query = `
            SELECT d.*, 
                   json_agg(json_build_object(
                       'id', dm.id,
                       's3_key', dm.s3_key,
                       'file_name', dm.file_name,
                       'file_type', dm.file_type,
                       'file_size', dm.file_size,
                       'created_at', dm.created_at
                   )) FILTER (WHERE dm.id IS NOT NULL) as document_media
            FROM documents d
            LEFT JOIN document_media dm ON d.id = dm.document_id
            WHERE d.id = $1 AND d.user_id = $2
            GROUP BY d.id
        `;
        const result = await pool.query(query, [document_id, user_id]);

        if (result.rows.length === 0) throw new Error('Document not found.');

        const doc = result.rows[0];
        
        // Parse keywords from JSON string to array
        if (doc.keywords && typeof doc.keywords === 'string') {
            try {
                doc.keywords = JSON.parse(doc.keywords);
            } catch (e) {
                doc.keywords = [];
            }
        }
        
        if (doc.document_media) {
            for (const media of doc.document_media) {
                if (media.s3_key) {
                    const command = new GetObjectCommand({ Bucket: BUCKET_NAME, Key: media.s3_key });
                    media.file_url = await getSignedUrl(s3Client, command, { expiresIn: 3600 });
                }
            }
        }

        return doc;
    }

    async softDeleteDocument(document_id, user_id) {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            // Get media files before deletion
            const mediaQuery = 'SELECT * FROM document_media WHERE document_id = $1';
            const mediaResult = await client.query(mediaQuery, [document_id]);

            // Delete files from S3
            for (const media of mediaResult.rows) {
                const deleteParams = {
                    Bucket: BUCKET_NAME,
                    Key: media.s3_key,
                };
                await s3Client.send(new DeleteObjectCommand(deleteParams));
            }

            // Delete media records
            await client.query('DELETE FROM document_media WHERE document_id = $1', [document_id]);

            // Delete document
            const deleteQuery = 'DELETE FROM documents WHERE id = $1 AND user_id = $2';
            const result = await client.query(deleteQuery, [document_id, user_id]);

            if (result.rowCount === 0) throw new Error('Document not found or unauthorized.');

            await client.query('COMMIT');
            return { message: 'Document and associated media removed.' };
        } catch (err) {
            await client.query('ROLLBACK');
            throw new Error(`Error deleting document: ${err.message}`);
        } finally {
            client.release();
        }
    }

    async getLedger(user_id) {
        const query = 'SELECT id, name, updated_at FROM documents WHERE user_id = $1 ORDER BY updated_at DESC';
        const result = await pool.query(query, [user_id]);

        return result.rows.map(doc => ({
            id: doc.id,
            name: doc.name,
            status: 'updated',
            time: doc.updated_at
        }));
    }

    async getUserProfile(user_id) {
        console.log("Fetching user profile for:", user_id);
        const query = 'SELECT first_name, last_name, dob, blood_group, username, email, phone, gender FROM users WHERE id = $1';
        const result = await pool.query(query, [user_id]);

        if (result.rows.length === 0) throw new Error('User not found.');

        const data = result.rows[0];
        let age = null;
        if (data.dob) {
            const birthDate = new Date(data.dob);
            const today = new Date();
            age = today.getFullYear() - birthDate.getFullYear();
            const m = today.getMonth() - birthDate.getMonth();
            if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
                age--;
            }
        }

        return {
            name: `${data.first_name} ${data.last_name}`,
            age,
            blood_group: data.blood_group,
            username: data.username,
            email: data.email,
            phone: data.phone,
            dob: data.dob,
            gender: data.gender
        };
    }

    async searchDocumentsByName(query, userId) {
        const searchQuery = 'SELECT id, name FROM documents WHERE name ILIKE $1 AND user_id = $2';
        const result = await pool.query(searchQuery, [`%${query}%`, userId]);
        return result.rows;
    }
}

module.exports = DocService;
